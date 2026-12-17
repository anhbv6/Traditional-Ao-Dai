import crypto from 'crypto'
import { prisma } from '@repo/db'
import { normalizeVietnamPhone, type Locale } from '@repo/shared'
import { hashToken } from '../../core/security/session'
import { type SendChatMessageBody } from './chat.schema'

export const CHAT_GUEST_COOKIE = 'chat_guest_token'
export const CHAT_GUEST_COOKIE_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000

const VN_OFFSET_MS = 7 * 60 * 60 * 1000
const OUT_OF_HOURS_COOLDOWN_MS = 6 * 60 * 60 * 1000

interface ConversationIdentity {
  customerId?: string
  guestToken?: string
}

export interface StorefrontChatMessageDto {
  id: string
  sender: 'me' | 'agent' | 'system'
  senderName: string | null
  content: string
  attachments: string[]
  sentAt: string
}

export interface StorefrontChatConversationDto {
  id: string | null
  status: 'OPEN' | 'WAITING_CUSTOMER' | 'RESOLVED'
  unreadByCustomer: number
  messages: StorefrontChatMessageDto[]
}

function toMessageDto(m: {
  id: string
  senderType: 'CUSTOMER' | 'STAFF' | 'SYSTEM'
  senderName: string | null
  content: string
  attachments: string[]
  createdAt: Date
}): StorefrontChatMessageDto {
  return {
    id: m.id,
    sender: m.senderType === 'CUSTOMER' ? 'me' : m.senderType === 'SYSTEM' ? 'system' : 'agent',
    senderName: m.senderName,
    content: m.content,
    attachments: m.attachments,
    sentAt: m.createdAt.toISOString(),
  }
}

/** Kiểm tra hiện tại có nằm ngoài khung giờ làm việc 08:30 - 20:30 giờ Việt Nam (UTC+7) hay không */
function isOutsideWorkingHours(now: Date): boolean {
  const vn = new Date(now.getTime() + VN_OFFSET_MS)
  const minutes = vn.getUTCHours() * 60 + vn.getUTCMinutes()
  return minutes < 8 * 60 + 30 || minutes >= 20 * 60 + 30
}

/** Đọc khung giờ làm việc hiển thị từ StorefrontSettings (nếu có) */
async function readWorkingHoursLabel(locale: Locale): Promise<string> {
  try {
    const row = await prisma.storefrontSettings.findUnique({ where: { id: 1 }, select: { settings: true } })
    if (row?.settings && typeof row.settings === 'object' && !Array.isArray(row.settings)) {
      const s = row.settings as Record<string, unknown>
      const raw = locale === 'en' ? s.workingHoursEn || s.workingHoursVi : s.workingHoursVi
      if (typeof raw === 'string' && raw.trim()) return raw.trim()
    }
  } catch {
    // Bỏ qua lỗi đọc cấu hình — dùng khung giờ mặc định
  }
  return locale === 'en' ? '08:30 – 20:30 daily' : '08:30 – 20:30 hằng ngày'
}

/**
 * Tìm hội thoại hiện tại của khách. Nếu khách vừa đăng nhập và có sẵn hội thoại khách vãng lai từ cookie,
 * tự động gắn `customerId` (hoặc gộp tin nhắn nếu tài khoản đã có hội thoại trước đó).
 */
async function resolveExistingConversation({ customerId, guestToken }: ConversationIdentity) {
  const guestTokenHash = guestToken ? hashToken(guestToken) : undefined

  const [customerConv, guestConv] = await Promise.all([
    customerId
      ? prisma.supportConversation.findFirst({
          where: { customerId },
          orderBy: { lastMessageAt: 'desc' },
        })
      : null,
    guestTokenHash
      ? prisma.supportConversation.findUnique({
          where: { guestTokenHash },
        })
      : null,
  ])

  // Khách vãng lai vừa đăng nhập: tự liên kết hoặc gộp hội thoại vãng lai vào tài khoản chính
  if (customerId && guestConv && !guestConv.customerId) {
    if (!customerConv) {
      return prisma.supportConversation.update({
        where: { id: guestConv.id },
        data: { customerId, guestTokenHash: null },
      })
    }

    // Đã có cả hội thoại cũ của tài khoản lẫn hội thoại vãng lai -> chuyển tin nhắn vãng lai sang hội thoại chính
    return prisma.$transaction(async (tx) => {
      await tx.supportMessage.updateMany({
        where: { conversationId: guestConv.id },
        data: { conversationId: customerConv.id },
      })
      const merged = await tx.supportConversation.update({
        where: { id: customerConv.id },
        data: {
          unreadByAdmin: customerConv.unreadByAdmin + guestConv.unreadByAdmin,
          unreadByCustomer: customerConv.unreadByCustomer + guestConv.unreadByCustomer,
          lastMessageAt:
            guestConv.lastMessageAt > customerConv.lastMessageAt ? guestConv.lastMessageAt : customerConv.lastMessageAt,
          lastMessagePreview:
            guestConv.lastMessageAt > customerConv.lastMessageAt
              ? guestConv.lastMessagePreview
              : customerConv.lastMessagePreview,
        },
      })
      await tx.supportConversation.delete({ where: { id: guestConv.id } })
      return merged
    })
  }

  return customerConv ?? guestConv ?? null
}

/** Lấy hội thoại hiện tại của khách cùng tối đa 60 tin nhắn gần nhất */
export async function getCustomerConversation(
  identity: ConversationIdentity,
  markRead: boolean,
): Promise<StorefrontChatConversationDto> {
  const conv = await resolveExistingConversation(identity)
  if (!conv) {
    return { id: null, status: 'OPEN', unreadByCustomer: 0, messages: [] }
  }

  const [messages] = await Promise.all([
    prisma.supportMessage.findMany({
      where: { conversationId: conv.id },
      select: { id: true, senderType: true, senderName: true, content: true, attachments: true, createdAt: true },
      orderBy: { createdAt: 'asc' },
      take: 60,
    }),
    markRead && conv.unreadByCustomer > 0
      ? prisma.supportConversation.update({ where: { id: conv.id }, data: { unreadByCustomer: 0 } })
      : Promise.resolve(null),
  ])

  return {
    id: conv.id,
    status: conv.status,
    unreadByCustomer: markRead ? 0 : conv.unreadByCustomer,
    messages: messages.map(toMessageDto),
  }
}

/**
 * Khách hàng gửi tin nhắn tới tiệm:
 * - Tạo hội thoại mới nếu chưa có (khách vãng lai sẽ được cấp `newGuestToken` để controller đặt cookie httpOnly)
 * - Tự mở lại hội thoại nếu đang `RESOLVED`
 * - Tự chèn 1 tin nhắn `SYSTEM` nếu đang ngoài giờ làm việc (cooldown 6 giờ)
 */
export async function sendCustomerMessage(
  identity: ConversationIdentity,
  body: SendChatMessageBody,
): Promise<{
  conversationId: string
  messages: StorefrontChatMessageDto[]
  newGuestToken?: string
}> {
  const now = new Date()
  let conv = await resolveExistingConversation(identity)
  let newGuestToken: string | undefined

  const normalizedPhone = body.guestPhone ? normalizeVietnamPhone(body.guestPhone) || undefined : undefined

  const customerUser = identity.customerId
    ? await prisma.user.findUnique({ where: { id: identity.customerId }, select: { name: true } })
    : null

  const previewText =
    body.content.trim().slice(0, 120) || (body.locale === 'en' ? '[Photo attachment]' : '[Đã gửi hình ảnh]')

  const shouldNotifyOutOfHours =
    isOutsideWorkingHours(now) &&
    (!conv?.outOfHoursNotifiedAt || now.getTime() - conv.outOfHoursNotifiedAt.getTime() >= OUT_OF_HOURS_COOLDOWN_MS)

  const workingHoursLabel = shouldNotifyOutOfHours ? await readWorkingHoursLabel(body.locale) : ''
  const outOfHoursText =
    body.locale === 'en'
      ? `Thiên Canh is currently outside working hours (${workingHoursLabel}). We have received your message and our stylist will reply as soon as we open.`
      : `Hiện đang ngoài giờ làm việc của tiệm (${workingHoursLabel}). Thiên Canh đã nhận được tin nhắn và sẽ phản hồi bạn sớm nhất ngay khi mở cửa ạ.`

  const createdMessages = await prisma.$transaction(async (tx) => {
    if (!conv) {
      let guestTokenHash: string | null = null
      if (!identity.customerId) {
        const rawToken = identity.guestToken || crypto.randomBytes(24).toString('hex')
        if (!identity.guestToken) newGuestToken = rawToken
        guestTokenHash = hashToken(rawToken)
      }

      conv = await tx.supportConversation.create({
        data: {
          customerId: identity.customerId ?? null,
          guestTokenHash,
          guestName: !identity.customerId ? body.guestName || null : null,
          guestPhone: !identity.customerId ? normalizedPhone || null : null,
          status: 'OPEN',
          unreadByAdmin: 1,
          unreadByCustomer: 0,
          lastMessagePreview: previewText,
          lastMessageAt: now,
          ...(shouldNotifyOutOfHours ? { outOfHoursNotifiedAt: now } : {}),
        },
      })
    } else {
      conv = await tx.supportConversation.update({
        where: { id: conv.id },
        data: {
          // Khách nhắn tiếp -> luôn chuyển về OPEN để lên hàng đợi chờ trả lời
          status: 'OPEN',
          unreadByAdmin: { increment: 1 },
          unreadByCustomer: 0,
          lastMessagePreview: previewText,
          lastMessageAt: now,
          ...(!identity.customerId && body.guestName ? { guestName: body.guestName } : {}),
          ...(!identity.customerId && normalizedPhone ? { guestPhone: normalizedPhone } : {}),
          ...(shouldNotifyOutOfHours ? { outOfHoursNotifiedAt: now } : {}),
        },
      })
    }

    const userMsg = await tx.supportMessage.create({
      data: {
        conversationId: conv.id,
        senderType: 'CUSTOMER',
        senderId: identity.customerId ?? null,
        senderName: customerUser?.name || conv.guestName || null,
        content: body.content,
        attachments: body.attachments,
      },
      select: { id: true, senderType: true, senderName: true, content: true, attachments: true, createdAt: true },
    })

    const batch = [userMsg]

    if (shouldNotifyOutOfHours) {
      const sysMsg = await tx.supportMessage.create({
        data: {
          conversationId: conv.id,
          senderType: 'SYSTEM',
          senderName: 'Thiên Canh',
          content: outOfHoursText,
          attachments: [],
        },
        select: { id: true, senderType: true, senderName: true, content: true, attachments: true, createdAt: true },
      })
      batch.push(sysMsg)
    }

    return batch
  })

  return {
    conversationId: conv!.id,
    messages: createdMessages.map(toMessageDto),
    newGuestToken,
  }
}
