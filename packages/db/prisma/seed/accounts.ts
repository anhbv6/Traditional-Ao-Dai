import bcrypt from 'bcryptjs'
import { prisma, type Permission, type Prisma, type User } from '../../src'
import { type SeedConfig, type SeededAccounts } from './types'

interface AccountSeed {
  email: string
  phone: string
  name: string
  password: string
  role: User['role']
  permissions?: Permission[]
}

const DEFAULT_ROLE_TEMPLATES: {
  code: string
  name: string
  nameEn: string
  description: string
  descriptionEn: string
  permissions: Permission[]
  order: number
}[] = [
  {
    code: 'SALES',
    name: 'Bán hàng & chăm khách',
    nameEn: 'Sales & customer care',
    description: 'Xử lý đơn hàng, tra cứu khách hàng và số đo may đo',
    descriptionEn: 'Handle orders, look up customers and tailoring measurements',
    permissions: ['MANAGE_ORDERS'],
    order: 1,
  },
  {
    code: 'WORKSHOP',
    name: 'Thợ xưởng',
    nameEn: 'Workshop tailor',
    description: 'Cập nhật công đoạn cắt, may, thêu và hoàn thiện tại xưởng',
    descriptionEn: 'Update cutting, sewing, embroidery, and finishing stages',
    permissions: ['UPDATE_TAILORING'],
    order: 2,
  },
  {
    code: 'STOCK',
    name: 'Kho & sản phẩm',
    nameEn: 'Stock & products',
    description: 'Quản lý danh mục, sản phẩm, tồn kho SKU, kho vải và bảng size',
    descriptionEn: 'Manage catalog, products, SKU stock, fabrics, and size charts',
    permissions: ['MANAGE_INVENTORY'],
    order: 3,
  },
  {
    code: 'CONTENT',
    name: 'Biên tập nội dung',
    nameEn: 'Content editor',
    description: 'Soạn và xuất bản bài viết tin tức, chuyên mục và câu hỏi thường gặp',
    descriptionEn: 'Write and publish articles, categories, and FAQs',
    permissions: ['MANAGE_CONTENT'],
    order: 4,
  },
  {
    code: 'STORE_MANAGER',
    name: 'Quản lý cửa hàng',
    nameEn: 'Store manager',
    description: 'Điều hành đơn hàng, xưởng may, kho sản phẩm và xem báo cáo doanh thu',
    descriptionEn: 'Oversee orders, workshop, inventory, and view revenue reports',
    permissions: ['MANAGE_ORDERS', 'UPDATE_TAILORING', 'MANAGE_INVENTORY', 'VIEW_REPORTS'],
    order: 5,
  },
]

/**
 * Đảm bảo 5 vai trò mẫu hệ thống luôn tồn tại (không ghi đè nếu Super Admin đã chỉnh trong DB).
 */
export async function seedRoleTemplates(): Promise<void> {
  for (const template of DEFAULT_ROLE_TEMPLATES) {
    await prisma.roleTemplate.upsert({
      where: { code: template.code },
      update: {},
      create: { ...template, isSystem: true },
    })
  }
}

/**
 * Tạo tài khoản nếu chưa có; đã có thì chỉ đảm bảo vai trò, quyền và trạng thái hoạt động.
 * KHÔNG ghi đè mật khẩu / SĐT của tài khoản đã tồn tại (người dùng có thể đã đổi).
 */
async function upsertAccount(seed: AccountSeed): Promise<User> {
  const now = new Date()
  const update: Prisma.UserUpdateInput = { role: seed.role, status: 'ACTIVE', lockedAt: null, lockedReason: null }
  if (seed.permissions) {
    update.permissions = seed.permissions
    update.permissionsUpdatedAt = now
  }

  return prisma.user.upsert({
    where: { email: seed.email },
    update,
    create: {
      email: seed.email,
      emailVerifiedAt: now,
      phone: seed.phone,
      phoneVerifiedAt: now,
      name: seed.name,
      passwordHash: await bcrypt.hash(seed.password, 10),
      passwordChangedAt: now,
      role: seed.role,
      permissions: seed.permissions ?? [],
      permissionsUpdatedAt: seed.role === 'STAFF' ? now : null,
    },
  })
}

/**
 * Super Admin + 5 vai trò mẫu hệ thống (luôn tạo) + tài khoản STAFF / CUSTOMER mẫu để thử phân quyền (chỉ khi bật demo)
 */
export async function seedAccounts(config: SeedConfig): Promise<SeededAccounts> {
  await seedRoleTemplates()

  const admin = await upsertAccount({ ...config.admin, name: 'System Admin', role: 'ADMIN' })
  console.log(`   👤 ADMIN    ${admin.email}`)

  if (!config.demo) {
    return { admin, staff: null, customer: null }
  }

  const staff = await upsertAccount({
    email: 'staff@aodai.local',
    phone: '0900000001',
    name: 'Nhân viên Demo',
    password: config.demoPassword,
    role: 'STAFF',
    // Quyền vận hành cơ bản; báo cáo, kho, nội dung để Super Admin cấp thêm khi cần
    permissions: ['MANAGE_ORDERS', 'UPDATE_TAILORING'],
  })
  const customer = await upsertAccount({
    email: 'customer@aodai.local',
    phone: '0900000002',
    name: 'Khách hàng Demo',
    password: config.demoPassword,
    role: 'CUSTOMER',
  })

  await prisma.userMeasurement.upsert({
    where: { id: '7f1c2a10-0000-4000-8000-0000000000a1' },
    update: {},
    create: {
      id: '7f1c2a10-0000-4000-8000-0000000000a1',
      userId: customer.id,
      profileName: 'Số đo của tôi',
      isDefault: true,
      height: 160,
      weight: 48,
      bust: 82,
      waist: 64,
      hips: 88,
      shoulder: 36,
      armLength: 56,
      shirtLength: 128,
      pantsLength: 102,
    },
  })

  console.log(`   👤 STAFF    ${staff.email}`)
  console.log(`   👤 CUSTOMER ${customer.email} (kèm 1 hồ sơ số đo)`)
  return { admin, staff, customer }
}
