"use client";

import React, { type ComponentProps } from "react";
import { usePathname, Link } from "@/i18n/routing";
import { useTranslations } from "next-intl";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";

interface BreadcrumbsProps {
  lastLabel?: string;
  className?: string;
}

export function Breadcrumbs({ lastLabel, className = "" }: BreadcrumbsProps) {
  const pathname = usePathname();
  const t = useTranslations("Breadcrumbs");

  // Cắt nhỏ đường dẫn (ví dụ: "/products/ao-dai-nhung" -> ["products", "ao-dai-nhung"])
  const segments = pathname.split("/").filter(Boolean);

  return (
    <Breadcrumb className={`mb-6 select-none ${className}`}>
      <BreadcrumbList className="flex-nowrap overflow-hidden text-[var(--text-light)]">
        {/* Trang chủ */}
        <BreadcrumbItem className="shrink-0">
          <BreadcrumbLink 
            render={<Link href="/" />}
            className="text-[var(--text-light)] transition-colors hover:text-[var(--primary-ink)]"
          >
            {t("home")}
          </BreadcrumbLink>
        </BreadcrumbItem>

        {segments.map((segment, index) => {
          const href = `/${segments.slice(0, index + 1).join("/")}`;
          const isLast = index === segments.length - 1;

          // Xác định nhãn hiển thị cho segment này
          let label = "";
          if (isLast && lastLabel) {
            label = lastLabel;
          } else if (t.has(segment)) {
            label = t(segment);
          } else {
            // Định dạng slug (ví dụ: "ao-dai-nhung" -> "Ao Dai Nhung")
            label = segment
              .split("-")
              .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
              .join(" ");
          }

          return (
            <React.Fragment key={href}>
              <BreadcrumbSeparator className="shrink-0 text-[var(--text-light)]/40" />
              <BreadcrumbItem className={isLast ? "min-w-0" : "shrink-0"}>
                {isLast ? (
                  <BreadcrumbPage className="block max-w-[200px] truncate font-semibold text-[var(--text-main)] sm:max-w-[380px] lg:max-w-[540px]" title={label}>
                    {label}
                  </BreadcrumbPage>
                ) : (
                  <BreadcrumbLink 
                    render={<Link href={href as ComponentProps<typeof Link>["href"]} />}
                    className="text-[var(--text-light)] transition-colors hover:text-[var(--primary-ink)]"
                  >
                    {label}
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
            </React.Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
