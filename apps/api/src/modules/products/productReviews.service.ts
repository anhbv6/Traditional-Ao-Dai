import { Prisma, prisma, type HelpfulVote } from '@repo/db'
import { BESPOKE_PRODUCT_SLUG } from '@repo/shared/bespoke'
import {
  type CatalogPaginationMeta,
  type CatalogReviewEligibleOrderItem,
  type CatalogReviewItem,
  type CatalogReviewSummary,
  type CatalogReviewViewer,
  type HelpfulVoteValue,
  type ProductReviewVoteResult,
  type PublicProductReviews,
} from '@repo/shared/catalog'
import { AppError } from '../../core/http/AppError'
import {
  type CreateProductReviewInput,
  type CreateProductReviewReplyInput,
  type ListProductReviewsInput,
  type VoteProductReviewInput,
} from './productReviews.schema'

interface RequestTrace {
  ipAddress: string | null
  userAgent: string | null
}

/** Tìm sản phẩm đang công khai theo slug (từ chối sản phẩm ẩn hoặc mẫu đặt may nội bộ) */
async function resolvePublicProduct(slug: string) {
  if (slug === BESPOKE_PRODUCT_SLUG) throw new AppError(404, 'PRODUCT_NOT_FOUND')
  const product = await prisma.product.findFirst({
    where: {
      slug,
      isActive: true,
      category: { isActive: true, OR: [{ parentId: null }, { parent: { isActive: true } }] },
    },
    select: { id: true, slug: true, name: true },
  })
  if (!product) throw new AppError(404, 'PRODUCT_NOT_FOUND')
  return product
}

/** Xác minh tài khoản khách hàng còn hoạt động trước khi ghi dữ liệu tương tác */
async function assertActiveUser(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, avatarUrl: true, status: true },
  })
  if (!user || user.status !== 'ACTIVE') {
    throw new AppError(403, 'ACCOUNT_INACTIVE')
  }
  return user
}

/** Khóa dòng Product trước khi đồng bộ lại cache điểm sao (tránh lệch số liệu khi đồng thời duyệt/xóa) */
async function lockProductRating(tx: Prisma.TransactionClient, productId: string) {
  await tx.$queryRaw`SELECT "id" FROM "Product" WHERE "id" = ${productId} FOR NO KEY UPDATE`
}

/** Đồng bộ cache điểm sao trên Product từ các đánh giá APPROVED chưa xóa mềm */
async function syncProductRating(tx: Prisma.TransactionClient, productId: string) {
  const agg = await tx.review.aggregate({
    where: { productId, status: 'APPROVED', deletedAt: null },
    _sum: { rating: true },
    _count: { rating: true },
  })
  await tx.product.update({
    where: { id: productId },
    data: { ratingSum: agg._sum.rating ?? 0, ratingCount: agg._count.rating },
  })
}

/** Đồng bộ số phản hồi 1 cấp APPROVED chưa xóa mềm trên Review */
async function syncReviewReplyCount(tx: Prisma.TransactionClient, reviewId: string) {
  const replyCount = await tx.reviewReply.count({
    where: { reviewId, status: 'APPROVED', deletedAt: null },
  })
  await tx.review.update({ where: { id: reviewId }, data: { replyCount } })
}

/** Lấy danh sách món hàng thuộc đơn đã giao (DELIVERED) của khách cho sản phẩm này mà chưa đánh giá */
async function findEligibleOrderItems(userId: string, productId: string): Promise<CatalogReviewEligibleOrderItem[]> {
  const items = await prisma.orderItem.findMany({
    where: {
      productId,
      order: { userId, orderStatus: 'DELIVERED' },
      review: null,
    },
    orderBy: { order: { updatedAt: 'desc' } },
    take: 10,
    select: {
      id: true,
      variantName: true,
      isCustomFit: true,
      order: { select: { orderNumber: true, updatedAt: true } },
    },
  })

  return items.map((item) => ({
    orderItemId: item.id,
    orderCode: item.order.orderNumber,
    variantLabel: item.variantName,
    isCustomFit: item.isCustomFit,
    deliveredAt: item.order.updatedAt.toISOString(),
  }))
}

/** Tính thống kê phân bố sao, số đánh giá có ảnh/video và số đánh giá xác thực đã mua */
async function buildReviewSummary(productId: string): Promise<CatalogReviewSummary> {
  const baseWhere: Prisma.ReviewWhereInput = { productId, status: 'APPROVED', deletedAt: null }
  const [grouped, withMediaCount, verifiedCount] = await Promise.all([
    prisma.review.groupBy({
      by: ['rating'],
      where: baseWhere,
      _count: { rating: true },
    }),
    prisma.review.count({ where: { ...baseWhere, media: { some: {} } } }),
    prisma.review.count({ where: { ...baseWhere, isVerifiedPurchase: true } }),
  ])

  const breakdown: Record<'1' | '2' | '3' | '4' | '5', number> = { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 }
  let totalCount = 0
  let ratingSum = 0

  for (const row of grouped) {
    const key = String(row.rating) as '1' | '2' | '3' | '4' | '5'
    if (key in breakdown) {
      breakdown[key] = row._count.rating
      totalCount += row._count.rating
      ratingSum += row.rating * row._count.rating
    }
  }

  return {
    average: totalCount > 0 ? Math.round((ratingSum / totalCount) * 10) / 10 : 0,
    totalCount,
    withMediaCount,
    verifiedCount,
    breakdown,
  }
}

/**
 * Danh sách đánh giá & bình luận phản hồi công khai của sản phẩm (phân trang, lọc sao / có ảnh / đã mua, sắp xếp).
 * Nếu có phiên đăng nhập (`viewerUserId`), trả thêm trạng thái bình chọn `myVote`, `isMine` và thông tin `viewer`
 * (quyền đánh giá + các món hàng đã giao đủ điều kiện gắn nhãn "Đã mua sản phẩm").
 */
export async function getPublicProductReviews(
  slug: string,
  query: ListProductReviewsInput,
  viewerUserId?: string
): Promise<{ data: PublicProductReviews; meta: CatalogPaginationMeta }> {
  const product = await resolvePublicProduct(slug)

  const where: Prisma.ReviewWhereInput = {
    productId: product.id,
    status: 'APPROVED',
    deletedAt: null,
    ...(query.rating !== undefined ? { rating: query.rating } : {}),
    ...(query.hasMedia === true ? { media: { some: {} } } : {}),
    ...(query.hasMedia === false ? { media: { none: {} } } : {}),
    ...(query.verifiedOnly === true ? { isVerifiedPurchase: true } : {}),
  }

  const orderBy: Prisma.ReviewOrderByWithRelationInput[] =
    query.sort === 'highest'
      ? [{ rating: 'desc' }, { createdAt: 'desc' }]
      : query.sort === 'lowest'
        ? [{ rating: 'asc' }, { createdAt: 'desc' }]
        : query.sort === 'helpful'
          ? [{ likeCount: 'desc' }, { createdAt: 'desc' }]
          : [{ createdAt: 'desc' }]

  const skip = (query.page - 1) * query.limit

  const [summary, totalItems, rows, viewer] = await Promise.all([
    buildReviewSummary(product.id),
    prisma.review.count({ where }),
    prisma.review.findMany({
      where,
      orderBy,
      skip,
      take: query.limit,
      select: {
        id: true,
        userId: true,
        rating: true,
        title: true,
        comment: true,
        variantLabel: true,
        isCustomFit: true,
        isVerifiedPurchase: true,
        status: true,
        likeCount: true,
        dislikeCount: true,
        replyCount: true,
        createdAt: true,
        user: { select: { name: true, avatarUrl: true } },
        media: {
          orderBy: { position: 'asc' },
          select: { id: true, type: true, url: true, thumbnailUrl: true },
        },
        replies: {
          where: { status: 'APPROVED', deletedAt: null },
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            userId: true,
            isShopReply: true,
            content: true,
            replyToReplyId: true,
            likeCount: true,
            dislikeCount: true,
            createdAt: true,
            user: { select: { name: true, avatarUrl: true } },
            replyToUser: { select: { name: true } },
          },
        },
      },
    }),
    (async (): Promise<CatalogReviewViewer> => {
      if (!viewerUserId) {
        return { isAuthenticated: false, canReview: false, myPendingReviewCount: 0, eligibleOrderItems: [] }
      }
      const [eligibleOrderItems, existingCount, pendingCount] = await Promise.all([
        findEligibleOrderItems(viewerUserId, product.id),
        prisma.review.count({ where: { productId: product.id, userId: viewerUserId, deletedAt: null } }),
        prisma.review.count({
          where: { productId: product.id, userId: viewerUserId, status: 'PENDING', deletedAt: null },
        }),
      ])
      return {
        isAuthenticated: true,
        // Khách có món hàng đã giao chưa đánh giá, hoặc chưa từng đánh giá sản phẩm này -> được gửi đánh giá
        canReview: eligibleOrderItems.length > 0 || existingCount === 0,
        myPendingReviewCount: pendingCount,
        eligibleOrderItems,
      }
    })(),
  ])

  // Nạp trạng thái bình chọn của khách hiện tại (1 truy vấn batch cho toàn trang)
  const reviewVoteMap = new Map<string, HelpfulVoteValue>()
  const replyVoteMap = new Map<string, HelpfulVoteValue>()

  if (viewerUserId && rows.length > 0) {
    const reviewIds = rows.map((r) => r.id)
    const replyIds = rows.flatMap((r) => r.replies.map((rep) => rep.id))
    const [reviewVotes, replyVotes] = await Promise.all([
      prisma.reviewVote.findMany({
        where: { userId: viewerUserId, reviewId: { in: reviewIds } },
        select: { reviewId: true, vote: true },
      }),
      replyIds.length > 0
        ? prisma.reviewReplyVote.findMany({
            where: { userId: viewerUserId, replyId: { in: replyIds } },
            select: { replyId: true, vote: true },
          })
        : Promise.resolve([]),
    ])
    for (const v of reviewVotes) reviewVoteMap.set(v.reviewId, v.vote)
    for (const v of replyVotes) replyVoteMap.set(v.replyId, v.vote)
  }

  const reviews: CatalogReviewItem[] = rows.map((row) => ({
    id: row.id,
    author: row.user.name,
    authorAvatar: row.user.avatarUrl,
    rating: row.rating,
    title: row.title,
    content: row.comment,
    variant: row.variantLabel,
    isCustomFit: row.isCustomFit,
    verified: row.isVerifiedPurchase,
    status: row.status === 'PENDING' ? 'PENDING' : 'APPROVED',
    likeCount: row.likeCount,
    dislikeCount: row.dislikeCount,
    replyCount: row.replyCount,
    myVote: reviewVoteMap.get(row.id) ?? null,
    isMine: Boolean(viewerUserId && row.userId === viewerUserId),
    createdAt: row.createdAt.toISOString(),
    media: row.media.map((m) => ({ id: m.id, type: m.type, url: m.url, thumbnailUrl: m.thumbnailUrl })),
    replies: row.replies.map((rep) => ({
      id: rep.id,
      author: rep.isShopReply ? 'Thiên Canh' : (rep.user?.name ?? null),
      authorAvatar: rep.isShopReply ? null : (rep.user?.avatarUrl ?? null),
      isShopReply: rep.isShopReply,
      content: rep.content,
      replyToAuthor: rep.replyToUser?.name ?? null,
      replyToReplyId: rep.replyToReplyId,
      likeCount: rep.likeCount,
      dislikeCount: rep.dislikeCount,
      myVote: replyVoteMap.get(rep.id) ?? null,
      isMine: Boolean(viewerUserId && !rep.isShopReply && rep.userId === viewerUserId),
      createdAt: rep.createdAt.toISOString(),
    })),
  }))

  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / query.limit)
  return {
    data: { summary, reviews, viewer },
    meta: {
      page: query.page,
      limit: query.limit,
      totalItems,
      totalPages,
      hasNextPage: totalPages > 0 && query.page < totalPages,
      hasPrevPage: query.page > 1 && totalPages > 0,
    },
  }
}

/**
 * Khách hàng đã đăng nhập gửi đánh giá sản phẩm (mặc định trạng thái PENDING chờ duyệt ở Admin).
 * - Tự động đối chiếu đơn hàng đã giao (`DELIVERED`) để gắn nhãn "Đã mua sản phẩm" + snapshot biến thể từ DB.
 * - Chống spam: không có món hàng mới đã giao thì mỗi tài khoản chỉ giữ tối đa 1 đánh giá đang tồn tại / sản phẩm.
 */
export async function createPublicProductReview(
  slug: string,
  userId: string,
  input: CreateProductReviewInput,
  trace: RequestTrace
): Promise<CatalogReviewItem> {
  const [product, user] = await Promise.all([resolvePublicProduct(slug), assertActiveUser(userId)])

  let linkedOrderId: string | null = null
  let linkedOrderItemId: string | null = null
  let variantLabel: string | null = null
  let isCustomFit = false
  let isVerifiedPurchase = false

  if (input.orderItemId) {
    const orderItem = await prisma.orderItem.findFirst({
      where: {
        id: input.orderItemId,
        productId: product.id,
        order: { userId: user.id },
      },
      select: {
        id: true,
        orderId: true,
        variantName: true,
        isCustomFit: true,
        order: { select: { orderStatus: true } },
        review: { select: { id: true } },
      },
    })
    if (!orderItem) throw new AppError(404, 'ORDER_ITEM_NOT_FOUND')
    if (orderItem.order.orderStatus !== 'DELIVERED') throw new AppError(400, 'ORDER_NOT_DELIVERED_FOR_REVIEW')
    if (orderItem.review) throw new AppError(409, 'ORDER_ITEM_ALREADY_REVIEWED')

    linkedOrderId = orderItem.orderId
    linkedOrderItemId = orderItem.id
    variantLabel = orderItem.variantName
    isCustomFit = orderItem.isCustomFit
    isVerifiedPurchase = true
  } else {
    // Tự động ghép với 1 món hàng đã giao chưa đánh giá nếu có
    const autoItem = await prisma.orderItem.findFirst({
      where: {
        productId: product.id,
        order: { userId: user.id, orderStatus: 'DELIVERED' },
        review: null,
      },
      orderBy: { order: { updatedAt: 'asc' } },
      select: { id: true, orderId: true, variantName: true, isCustomFit: true },
    })

    if (autoItem) {
      linkedOrderId = autoItem.orderId
      linkedOrderItemId = autoItem.id
      variantLabel = autoItem.variantName
      isCustomFit = autoItem.isCustomFit
      isVerifiedPurchase = true
    } else {
      const existing = await prisma.review.findFirst({
        where: { productId: product.id, userId: user.id, deletedAt: null },
        select: { id: true },
      })
      if (existing) throw new AppError(409, 'REVIEW_ALREADY_SUBMITTED')
    }
  }

  try {
    const created = await prisma.review.create({
      data: {
        productId: product.id,
        userId: user.id,
        rating: input.rating,
        title: input.title ?? null,
        comment: input.comment,
        status: 'PENDING',
        orderId: linkedOrderId,
        orderItemId: linkedOrderItemId,
        isVerifiedPurchase,
        variantLabel,
        isCustomFit,
        ipAddress: trace.ipAddress?.slice(0, 64) ?? null,
        userAgent: trace.userAgent?.slice(0, 255) ?? null,
        media:
          input.media && input.media.length > 0
            ? {
                create: input.media.map((item, position) => ({
                  type: item.type ?? 'IMAGE',
                  url: item.url,
                  thumbnailUrl: item.thumbnailUrl ?? null,
                  position,
                })),
              }
            : undefined,
      },
      select: {
        id: true,
        rating: true,
        title: true,
        comment: true,
        variantLabel: true,
        isCustomFit: true,
        isVerifiedPurchase: true,
        likeCount: true,
        dislikeCount: true,
        replyCount: true,
        createdAt: true,
        media: { orderBy: { position: 'asc' }, select: { id: true, type: true, url: true, thumbnailUrl: true } },
      },
    })

    return {
      id: created.id,
      author: user.name,
      authorAvatar: user.avatarUrl,
      rating: created.rating,
      title: created.title,
      content: created.comment,
      variant: created.variantLabel,
      isCustomFit: created.isCustomFit,
      verified: created.isVerifiedPurchase,
      status: 'PENDING',
      likeCount: created.likeCount,
      dislikeCount: created.dislikeCount,
      replyCount: created.replyCount,
      myVote: null,
      isMine: true,
      createdAt: created.createdAt.toISOString(),
      media: created.media,
      replies: [],
    }
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new AppError(409, 'ORDER_ITEM_ALREADY_REVIEWED')
    }
    throw error
  }
}

/** Khách hàng tự xóa mềm đánh giá của chính mình (nếu đã duyệt thì cập nhật lại điểm sao Product) */
export async function deleteOwnProductReview(slug: string, reviewId: string, userId: string): Promise<{ id: string }> {
  const [product] = await Promise.all([resolvePublicProduct(slug), assertActiveUser(userId)])

  const existing = await prisma.review.findFirst({
    where: { id: reviewId, productId: product.id, deletedAt: null },
    select: { id: true, userId: true, status: true },
  })
  if (!existing) throw new AppError(404, 'PRODUCT_REVIEW_NOT_FOUND')
  if (existing.userId !== userId) throw new AppError(403, 'FORBIDDEN_REVIEW_ACTION')

  await prisma.$transaction(async (tx) => {
    await lockProductRating(tx, product.id)
    await tx.review.update({
      where: { id: existing.id },
      data: { deletedAt: new Date(), deletedById: userId, orderItemId: null },
    })
    if (existing.status === 'APPROVED') {
      await syncProductRating(tx, product.id)
    }
  })

  return { id: existing.id }
}

/**
 * Khách hàng gửi bình luận phản hồi 1 cấp dưới một đánh giá đã duyệt (mặc định PENDING chờ duyệt).
 * Hỗ trợ `@tag` một phản hồi khác trong cùng đánh giá qua `replyToReplyId` (server tự tra `replyToUserId`).
 */
export async function createPublicProductReviewReply(
  slug: string,
  reviewId: string,
  userId: string,
  input: CreateProductReviewReplyInput,
  trace: RequestTrace
) {
  const [product, user] = await Promise.all([resolvePublicProduct(slug), assertActiveUser(userId)])

  const parentReview = await prisma.review.findFirst({
    where: { id: reviewId, productId: product.id, status: 'APPROVED', deletedAt: null },
    select: { id: true },
  })
  if (!parentReview) throw new AppError(404, 'PRODUCT_REVIEW_NOT_FOUND')

  let replyToUserId: string | null = null
  let replyToAuthor: string | null = null
  let replyToReplyId: string | null = null

  if (input.replyToReplyId) {
    const targetReply = await prisma.reviewReply.findFirst({
      where: { id: input.replyToReplyId, reviewId: parentReview.id, status: 'APPROVED', deletedAt: null },
      select: { id: true, userId: true, isShopReply: true, user: { select: { name: true } } },
    })
    if (!targetReply) throw new AppError(404, 'PRODUCT_REVIEW_REPLY_NOT_FOUND')
    replyToReplyId = targetReply.id
    replyToUserId = targetReply.isShopReply ? null : targetReply.userId
    replyToAuthor = targetReply.isShopReply ? 'Thiên Canh' : (targetReply.user?.name ?? null)
  }

  const created = await prisma.reviewReply.create({
    data: {
      reviewId: parentReview.id,
      userId: user.id,
      isShopReply: false,
      replyToUserId,
      replyToReplyId,
      content: input.content,
      status: 'PENDING',
      ipAddress: trace.ipAddress?.slice(0, 64) ?? null,
      userAgent: trace.userAgent?.slice(0, 255) ?? null,
    },
    select: {
      id: true,
      content: true,
      replyToReplyId: true,
      likeCount: true,
      dislikeCount: true,
      status: true,
      createdAt: true,
    },
  })

  return {
    id: created.id,
    author: user.name,
    authorAvatar: user.avatarUrl,
    isShopReply: false,
    content: created.content,
    replyToAuthor,
    replyToReplyId: created.replyToReplyId,
    likeCount: created.likeCount,
    dislikeCount: created.dislikeCount,
    myVote: null,
    isMine: true,
    status: created.status,
    createdAt: created.createdAt.toISOString(),
  }
}

/** Khách hàng tự xóa mềm phản hồi của chính mình */
export async function deleteOwnProductReviewReply(
  slug: string,
  reviewId: string,
  replyId: string,
  userId: string
): Promise<{ id: string }> {
  const [product] = await Promise.all([resolvePublicProduct(slug), assertActiveUser(userId)])

  const existing = await prisma.reviewReply.findFirst({
    where: {
      id: replyId,
      reviewId,
      isShopReply: false,
      deletedAt: null,
      review: { productId: product.id, deletedAt: null },
    },
    select: { id: true, userId: true, status: true },
  })
  if (!existing) throw new AppError(404, 'PRODUCT_REVIEW_REPLY_NOT_FOUND')
  if (existing.userId !== userId) throw new AppError(403, 'FORBIDDEN_REVIEW_ACTION')

  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Review" WHERE "id" = ${reviewId} FOR NO KEY UPDATE`
    await tx.reviewReply.update({
      where: { id: existing.id },
      data: { deletedAt: new Date(), deletedById: userId },
    })
    if (existing.status === 'APPROVED') {
      await syncReviewReplyCount(tx, reviewId)
    }
  })

  return { id: existing.id }
}

/**
 * Bình chọn Hữu ích (`LIKE`) / Không hữu ích (`DISLIKE`) hoặc gỡ bình chọn (`null` / bấm lặp lại giá trị cũ)
 * cho đánh giá sản phẩm. Cập nhật đếm trong transaction để tránh lệch số liệu.
 */
export async function votePublicProductReview(
  slug: string,
  reviewId: string,
  userId: string,
  input: VoteProductReviewInput
): Promise<ProductReviewVoteResult> {
  const [product] = await Promise.all([resolvePublicProduct(slug), assertActiveUser(userId)])

  return prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "Review"
      WHERE "id" = ${reviewId}
        AND "productId" = ${product.id}
        AND "status" = 'APPROVED'
        AND "deletedAt" IS NULL
      FOR NO KEY UPDATE
    `
    if (locked.length === 0) throw new AppError(404, 'PRODUCT_REVIEW_NOT_FOUND')

    const existing = await tx.reviewVote.findUnique({
      where: { reviewId_userId: { reviewId, userId } },
      select: { vote: true },
    })

    let nextVote: HelpfulVote | null = input.vote
    if (nextVote === null || existing?.vote === nextVote) {
      if (existing) {
        await tx.reviewVote.delete({ where: { reviewId_userId: { reviewId, userId } } })
      }
      nextVote = null
    } else {
      await tx.reviewVote.upsert({
        where: { reviewId_userId: { reviewId, userId } },
        update: { vote: nextVote },
        create: { reviewId, userId, vote: nextVote },
      })
    }

    const counts = await tx.reviewVote.groupBy({
      by: ['vote'],
      where: { reviewId },
      _count: { vote: true },
    })
    const likeCount = counts.find((c) => c.vote === 'LIKE')?._count.vote ?? 0
    const dislikeCount = counts.find((c) => c.vote === 'DISLIKE')?._count.vote ?? 0

    await tx.review.update({ where: { id: reviewId }, data: { likeCount, dislikeCount } })

    return { targetId: reviewId, myVote: nextVote, likeCount, dislikeCount }
  })
}

/**
 * Bình chọn Hữu ích (`LIKE`) / Không hữu ích (`DISLIKE`) hoặc gỡ bình chọn (`null` / bấm lặp lại)
 * cho một bình luận phản hồi dưới đánh giá sản phẩm.
 */
export async function votePublicProductReviewReply(
  slug: string,
  reviewId: string,
  replyId: string,
  userId: string,
  input: VoteProductReviewInput
): Promise<ProductReviewVoteResult> {
  const [product] = await Promise.all([resolvePublicProduct(slug), assertActiveUser(userId)])

  return prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<{ id: string }[]>`
      SELECT rr."id" FROM "ReviewReply" rr
      INNER JOIN "Review" r ON r."id" = rr."reviewId"
      WHERE rr."id" = ${replyId}
        AND rr."reviewId" = ${reviewId}
        AND r."productId" = ${product.id}
        AND r."status" = 'APPROVED'
        AND r."deletedAt" IS NULL
        AND rr."status" = 'APPROVED'
        AND rr."deletedAt" IS NULL
      FOR NO KEY UPDATE OF rr
    `
    if (locked.length === 0) throw new AppError(404, 'PRODUCT_REVIEW_REPLY_NOT_FOUND')

    const existing = await tx.reviewReplyVote.findUnique({
      where: { replyId_userId: { replyId, userId } },
      select: { vote: true },
    })

    let nextVote: HelpfulVote | null = input.vote
    if (nextVote === null || existing?.vote === nextVote) {
      if (existing) {
        await tx.reviewReplyVote.delete({ where: { replyId_userId: { replyId, userId } } })
      }
      nextVote = null
    } else {
      await tx.reviewReplyVote.upsert({
        where: { replyId_userId: { replyId, userId } },
        update: { vote: nextVote },
        create: { replyId, userId, vote: nextVote },
      })
    }

    const counts = await tx.reviewReplyVote.groupBy({
      by: ['vote'],
      where: { replyId },
      _count: { vote: true },
    })
    const likeCount = counts.find((c) => c.vote === 'LIKE')?._count.vote ?? 0
    const dislikeCount = counts.find((c) => c.vote === 'DISLIKE')?._count.vote ?? 0

    await tx.reviewReply.update({ where: { id: replyId }, data: { likeCount, dislikeCount } })

    return { targetId: replyId, myVote: nextVote, likeCount, dislikeCount }
  })
}
