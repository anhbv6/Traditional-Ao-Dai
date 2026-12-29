import React, { type ComponentProps } from "react";
import Image from "next/image";
import { ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";

export interface PageIntroCrumb {
  key?: string;
  label: string;
  href?: ComponentProps<typeof Link>["href"];
  onClick?: () => void;
}

export interface PageIntroBanner {
  image: string;
  mobileImage?: string | null;
  eyebrow?: string | null;
  comingSoon?: boolean;
}

interface PageIntroProps {
  /** Nhãn cấp hiện tại cho breadcrumb mặc định (Trang chủ › <eyebrow>) khi không truyền `crumbs` */
  eyebrow?: string;
  title: string;
  subtitle?: string | null;
  /** Đường dẫn breadcrumb tùy biến (nhiều cấp hoặc có thao tác bấm đổi ngữ cảnh) */
  crumbs?: PageIntroCrumb[];
  /** Dải bìa ngang mảnh (slim lookbook banner) khi trang / ngữ cảnh có ảnh bìa riêng */
  banner?: PageIntroBanner | null;
  className?: string;
}

/**
 * Đầu trang gọn kiểu biên tập dùng chung trên toàn storefront (Cửa hàng, Thư mục vải, Tin tức, Liên hệ, Hỏi đáp, Tra cứu đơn, Điều khoản...):
 * - Breadcrumb cố định ở trên cùng (mặc định `Trang chủ › <eyebrow>`, hoặc tùy biến `crumbs`).
 * - Tiêu đề Playfair cỡ vừa căn trái + mô tả ngắn gọn 1 cột để nội dung chính lên ngay khung nhìn đầu.
 * - Khi truyền `banner` có ảnh: chuyển sang dải bìa ngang mảnh (slim lookbook banner) lấy ảnh thật phủ chữ sáng rõ.
 */
export function PageIntro({ eyebrow, title, subtitle, crumbs, banner, className }: PageIntroProps) {
  const tc = useTranslations("Common");

  const resolvedCrumbs: PageIntroCrumb[] =
    crumbs && crumbs.length > 0
      ? crumbs
      : eyebrow
        ? [
            { key: "home", label: tc("home"), href: "/" },
            { key: "current", label: eyebrow },
          ]
        : [];

  const hasBanner = Boolean(banner?.image);

  return (
    <header className={cn("space-y-2.5", className)}>
      {resolvedCrumbs.length > 0 ? (
        <nav aria-label="breadcrumb" className="select-none">
          <ol className="flex flex-wrap items-center gap-1.5 text-xs text-(--text-light) sm:gap-2">
            {resolvedCrumbs.map((crumb, index) => {
              const isLast = index === resolvedCrumbs.length - 1;
              const crumbKey = crumb.key ?? `${crumb.label}-${index}`;
              return (
                <React.Fragment key={crumbKey}>
                  {index > 0 ? (
                    <li role="presentation" aria-hidden="true" className="inline-flex items-center text-(--text-light)/45">
                      <ChevronRight className="size-3.5" />
                    </li>
                  ) : null}
                  <li className="inline-flex items-center">
                    {isLast ? (
                      <span aria-current="page" className="font-medium text-(--text-main)">
                        {crumb.label}
                      </span>
                    ) : crumb.href ? (
                      <Link href={crumb.href} className="text-(--text-light) transition-colors hover:text-(--primary-ink)">
                        {crumb.label}
                      </Link>
                    ) : crumb.onClick ? (
                      <button
                        type="button"
                        onClick={crumb.onClick}
                        className="cursor-pointer text-(--text-light) transition-colors hover:text-(--primary-ink)"
                      >
                        {crumb.label}
                      </button>
                    ) : (
                      <span className="text-(--text-light)">{crumb.label}</span>
                    )}
                  </li>
                </React.Fragment>
              );
            })}
          </ol>
        </nav>
      ) : null}

      {hasBanner && banner ? (
        <div className="relative h-[168px] overflow-hidden rounded-[2px] border border-(--border)/60 bg-[#231417] sm:h-[196px] lg:h-[212px]">
          {banner.mobileImage && banner.mobileImage !== banner.image ? (
            <>
              <Image
                src={banner.mobileImage}
                alt={title}
                fill
                priority
                sizes="100vw"
                className="object-cover object-center sm:hidden"
              />
              <Image
                src={banner.image}
                alt={title}
                fill
                priority
                sizes="(min-width: 1536px) 1440px, 100vw"
                className="hidden object-cover object-center sm:block"
              />
            </>
          ) : (
            <Image
              src={banner.image}
              alt={title}
              fill
              priority
              sizes="(min-width: 1536px) 1440px, 100vw"
              className="object-cover object-center"
            />
          )}

          {/* Lớp phủ tối ấm từ trái sang phải giúp chữ trắng luôn nổi rõ trên mọi nền ảnh */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-linear-to-r from-[#1A0D10]/85 via-[#1A0D10]/55 to-[#1A0D10]/15"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-linear-to-t from-[#1A0D10]/35 via-transparent to-transparent"
          />

          <div className="relative z-10 flex h-full max-w-xl flex-col justify-end px-5 py-4 sm:px-8 sm:py-6">
            {banner.eyebrow ? (
              <p className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[2.4px] text-white/80">
                {banner.comingSoon ? (
                  <span aria-hidden="true" className="size-1.5 rounded-full bg-amber-300" />
                ) : null}
                <span>{banner.eyebrow}</span>
              </p>
            ) : null}
            <h1 className="mt-1 font-[family-name:var(--font-playfair)] text-[1.625rem] font-semibold leading-[1.14] tracking-[-0.01em] text-white sm:text-[2.125rem]">
              {title}
            </h1>
            {subtitle ? (
              <p className="mt-1.5 line-clamp-2 text-[13px] leading-5.5 text-white/85 sm:text-sm">
                {subtitle}
              </p>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="pt-0.5">
          <h1 className="font-[family-name:var(--font-playfair)] text-[1.625rem] font-semibold leading-[1.18] tracking-[-0.01em] text-(--text-main) sm:text-[2rem]">
            {title}
          </h1>
          {subtitle ? (
            <p className="mt-1.5 max-w-2xl text-[13.5px] leading-6 text-(--text-light) sm:text-sm">
              {subtitle}
            </p>
          ) : null}
        </div>
      )}
    </header>
  );
}
