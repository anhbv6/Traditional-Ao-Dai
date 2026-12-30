import createMiddleware from 'next-intl/middleware';
import { type NextRequest, NextResponse } from 'next/server';
import { routing } from './i18n/routing';
import { detectPreferredLocale } from './i18n/detectLocale';
import { AUTH_COOKIES, type Locale } from '@repo/shared';
import { verifyAdminToken, verifyStoreRefreshToken } from './lib/jwt.server';
import { requiresCustomerSession, resolveCustomerLoginRedirect } from './lib/storefront-session';

const intlMiddleware = createMiddleware(routing);

const CLIENT_AUTH_ROUTES = new Set([
  '/login',
  '/signin',
  '/forgot',
  '/changePassword',
]);

export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1. Phân tích locale và path thuần không chứa locale
  const pathnameSegments = pathname.split('/').filter(Boolean);
  const firstSegment = pathnameSegments[0];
  const isLocale = (routing.locales as readonly string[]).includes(firstSegment);

  // URL chưa có tiền tố ngôn ngữ → tự nhận diện (cookie đã chọn → Accept-Language), không phải vi / en thì dùng en.
  // Chuyển hướng ngay tại đây để mọi bước bảo vệ bên dưới luôn làm việc với đường dẫn có locale.
  if (!isLocale) {
    const url = request.nextUrl.clone();
    url.pathname = `/${detectPreferredLocale(request)}${pathname === '/' ? '' : pathname}`;
    return NextResponse.redirect(url);
  }

  const currentLocale = firstSegment as Locale;
  const pathWithoutLocale = `/${pathnameSegments.slice(1).join('/')}`;

  // 2. Đọc cookie xác thực
  // admin_token phải được xác minh chữ ký RS256 + hạn dùng + audience `admin`; vai trò lấy từ payload đã ký,
  // KHÔNG lấy từ cookie admin_session (client có thể tự sửa)
  const adminPayload = verifyAdminToken(request.cookies.get(AUTH_COOKIES.adminToken)?.value);
  const adminRole =
    adminPayload?.role === 'ADMIN' || adminPayload?.role === 'STAFF' ? adminPayload.role : null;
  const hasValidAdminToken = Boolean(adminRole);
  // Cùng origin với API nên proxy đọc được cookie httpOnly `refreshToken` do Backend đặt
  const storeRefreshToken = request.cookies.get(AUTH_COOKIES.refreshToken)?.value;
  const storePayload = verifyStoreRefreshToken(storeRefreshToken);
  const userLoggedIn = Boolean(storePayload);

  // 3. Bảo vệ khu vực Admin (/admin, /admin/dashboard, /admin/staff...)
  if (pathWithoutLocale === '/admin' || pathWithoutLocale.startsWith('/admin/')) {
    const isLoginPage = pathWithoutLocale === '/admin/login';

    if (isLoginPage) {
      // Phiên đã bị thu hồi phía server (đăng xuất ở nơi khác, bị khóa...) -> xóa cookie cũ, ở lại trang đăng nhập
      if (request.nextUrl.searchParams.get('expired') === '1') {
        const response = intlMiddleware(request);
        response.cookies.delete(AUTH_COOKIES.adminToken);
        response.cookies.delete(AUTH_COOKIES.adminSessionHint);
        return response;
      }
      if (hasValidAdminToken) {
        return NextResponse.redirect(
          new URL(`/${currentLocale}/admin/dashboard`, request.url)
        );
      }
      return intlMiddleware(request);
    }

    // KHÁCH HÀNG đang đăng nhập storefront cố truy cập admin -> 403 Forbidden.
    // Nhân viên đăng nhập storefront chưa có phiên quản trị -> đi tiếp tới trang đăng nhập admin bên dưới.
    if (!hasValidAdminToken && storePayload?.role === 'CUSTOMER') {
      return NextResponse.redirect(
        new URL(`/${currentLocale}/403`, request.url)
      );
    }

    if (!hasValidAdminToken) {
      return NextResponse.redirect(
        new URL(`/${currentLocale}/admin/login`, request.url)
      );
    }

    // Chặn sớm các route chỉ dành cho Super Admin (đồng bộ với ADMIN_MODULE_ACCESS)
    // Lưu ý: `/admin/approvals/mine` là màn riêng cho STAFF nên không nằm trong danh sách chặn này.
    const isUnder = (prefix: string) =>
      pathWithoutLocale === prefix || pathWithoutLocale.startsWith(`${prefix}/`);
    const isSuperAdminRoute =
      isUnder('/admin/staff') ||
      isUnder('/admin/vouchers') ||
      isUnder('/admin/sale-events') ||
      isUnder('/admin/settings/general') ||
      isUnder('/admin/settings/shipping-payment') ||
      isUnder('/admin/settings/permissions') ||
      (isUnder('/admin/approvals') && !isUnder('/admin/approvals/mine'));

    if (isSuperAdminRoute && adminRole !== 'ADMIN') {
      // Nhân viên Staff không có quyền vào các màn chỉ dành cho Super Admin -> redirect về dashboard
      return NextResponse.redirect(
        new URL(`/${currentLocale}/admin/dashboard`, request.url)
      );
    }

    return intlMiddleware(request);
  }

  // 4. Bảo vệ trang cá nhân khách hàng (/profile/*, /my-orders/*, /notifications)
  if (requiresCustomerSession(pathWithoutLocale)) {
    if (!userLoggedIn) {
      const loginUrl = new URL(`/${currentLocale}/login`, request.url);
      loginUrl.searchParams.set('redirect', pathname + request.nextUrl.search);
      return NextResponse.redirect(loginUrl);
    }
    return intlMiddleware(request);
  }

  // 5. Chuyển hướng khi người dùng đã login cố vào lại các trang auth
  if (CLIENT_AUTH_ROUTES.has(pathWithoutLocale)) {
    if (userLoggedIn && !(pathWithoutLocale === '/login' && request.nextUrl.searchParams.get('expired') === '1')) {
      const target = resolveCustomerLoginRedirect(request.nextUrl.searchParams.get('redirect') ?? undefined, currentLocale);
      return NextResponse.redirect(new URL(target, request.url));
    }
    return intlMiddleware(request);
  }

  // 6. Cho phép next-intl xử lý định tuyến đa ngôn ngữ cho tất cả các trang còn lại
  return intlMiddleware(request);
}

export const config = {
  matcher: ['/((?!api|_next|_vercel|.*\\..*).*)'],
};
