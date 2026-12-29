"use client";

import { useEffect, useMemo, useState } from "react";
import { Flower2, Leaf, Megaphone, Snowflake, Sparkles, Sun, X } from "lucide-react";
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "motion/react";
import { useLocale, useTranslations } from "next-intl";
import { localizedSetting, type StorefrontSeason } from "@repo/shared/storefront-settings";
import { ChristmasSnow } from "@/components/effects/ChristmasSnow";
import { TetBlossoms } from "@/components/effects/TetBlossoms";
import { useActiveStorefrontSeason } from "@/hooks/useActiveStorefrontSeason";
import { useStorefrontSettings } from "@/components/providers/SiteBrandContext";
import { Link } from "@/i18n/routing";

const EASE = [0.22, 1, 0.36, 1] as const;
const ROTATE_INTERVAL_MS = 5500;
const DISMISS_STORAGE_PREFIX = "tc_banner_dismissed:";

type BannerMessage =
  | {
      id: string;
      kind: "season";
      seasonKind: StorefrontSeason;
      text: string;
      href: string;
    }
  | {
      id: string;
      kind: "announcement";
      text: string;
      href: string;
    };

/** Icon nhỏ tinh tế đặt đối xứng bên trái theo đúng ngữ cảnh của từng dải tin */
function BannerLeadingIcon({ item }: { item: BannerMessage }) {
  const iconProps = { size: 14, strokeWidth: 1.65, "aria-hidden": true as const };

  if (item.kind === "announcement") {
    return <Megaphone {...iconProps} />;
  }

  switch (item.seasonKind) {
    case "TET":
    case "SPRING":
      return <Flower2 {...iconProps} />;
    case "CHRISTMAS":
    case "WINTER":
      return <Snowflake {...iconProps} />;
    case "SUMMER":
      return <Sun {...iconProps} />;
    case "AUTUMN":
      return <Leaf {...iconProps} />;
    default:
      return <Sparkles {...iconProps} />;
  }
}

/**
 * Thanh thông báo hợp nhất (Thông báo cửa hàng + Thông điệp dải đầu trang mùa lễ hội):
 * - Gộp thành đúng 1 dải mảnh 36px trên nền `--bg-wine` đồng bộ theo mùa & Light/Dark.
 * - Chỉ hiển thị thông điệp (không hiển thị tên sự kiện), bỏ toàn bộ mũi tên — bấm trực tiếp vào thông điệp để chuyển trang.
 * - Bên trái đặt icon tương ứng (loa cho thông báo cửa hàng, hoa/tuyết… theo sự kiện) đối xứng với nút `×` ở mép phải.
 * - Hiệu ứng rơi theo mùa (`TetBlossoms` / `ChristmasSnow`) chỉ chạy trên nền khi đang hiển thị slide sự kiện, không chạy ở slide thông báo thường.
 */
export function StorefrontBanners() {
  const locale = useLocale();
  const t = useTranslations("Common");
  const reduceMotion = useReducedMotion();
  const theme = useStorefrontSettings()?.theme;
  const season = useActiveStorefrontSeason();

  const items = useMemo<BannerMessage[]>(() => {
    if (!theme) return [];
    const list: BannerMessage[] = [];

    const event = theme.seasonEvent?.kind === season ? theme.seasonEvent : null;
    if (event) {
      const text = localizedSetting(event.bannerVi, event.bannerEn, locale).trim();
      if (text) {
        list.push({
          id: `season:${event.kind}`,
          kind: "season",
          seasonKind: event.kind,
          text,
          href: (event.bannerLink || "").trim(),
        });
      }
    }

    if (theme.announcementEnabled) {
      const text = localizedSetting(theme.announcementVi, theme.announcementEn, locale).trim();
      if (text) {
        list.push({
          id: "announcement",
          kind: "announcement",
          text,
          href: (theme.announcementLink || "").trim(),
        });
      }
    }

    return list;
  }, [theme, season, locale]);

  // Dấu vân tay nội dung để nếu Admin đổi thông báo mới thì thanh tự hiện lại
  const fingerprint = useMemo(
    () => items.map((item) => `${item.id}|${item.text}|${item.href}`).join("||"),
    [items]
  );

  const [dismissedKey, setDismissedKey] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  // Đọc trạng thái ẩn trong phiên từ sessionStorage (an toàn hydration)
  useEffect(() => {
    if (!fingerprint) return;
    try {
      const stored = window.sessionStorage.getItem(`${DISMISS_STORAGE_PREFIX}${fingerprint}`);
      if (stored === "1") {
        const rafId = window.requestAnimationFrame(() => setDismissedKey(fingerprint));
        return () => window.cancelAnimationFrame(rafId);
      }
    } catch {
      // Bỏ qua khi trình duyệt chặn storage
    }
  }, [fingerprint]);

  const total = items.length;
  const isDismissed = Boolean(fingerprint && dismissedKey === fingerprint);

  useEffect(() => {
    if (total <= 1 || isPaused || isDismissed || reduceMotion) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % total);
    }, ROTATE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [total, isPaused, isDismissed, reduceMotion]);

  if (total === 0 || isDismissed) return null;

  const current = items[index % total];
  const activeEffectKind =
    current.kind === "season" && (current.seasonKind === "TET" || current.seasonKind === "CHRISTMAS")
      ? current.seasonKind
      : null;

  const handleDismiss = () => {
    setDismissedKey(fingerprint);
    try {
      window.sessionStorage.setItem(`${DISMISS_STORAGE_PREFIX}${fingerprint}`, "1");
    } catch {
      // Bỏ qua khi trình duyệt chặn storage
    }
  };

  const textNode = (
    <span className="truncate font-normal text-[#FAF7F4]/92 transition-colors group-hover/banner-link:text-[#FAF7F4]">
      {current.text}
    </span>
  );

  return (
    <MotionConfig reducedMotion="user">
      <div
        role="region"
        aria-live="polite"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onFocusCapture={() => setIsPaused(true)}
        onBlurCapture={() => setIsPaused(false)}
        className="relative overflow-hidden border-b border-white/10 bg-(--bg-wine) font-[family-name:var(--font-lora)] text-[#FAF7F4]"
      >
        {/* Hiệu ứng rơi chỉ xuất hiện khi đang hiển thị slide sự kiện Tết / Giáng sinh (không chạy trên thông báo thường) */}
        <AnimatePresence initial={false}>
          {activeEffectKind === "TET" ? (
            <motion.div
              key="effect-tet"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.45, ease: EASE }}
              className="pointer-events-none absolute inset-0 z-0"
            >
              <TetBlossoms depth="back" density={0.65} className="opacity-85" />
            </motion.div>
          ) : activeEffectKind === "CHRISTMAS" ? (
            <motion.div
              key="effect-christmas"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.45, ease: EASE }}
              className="pointer-events-none absolute inset-0 z-0"
            >
              <ChristmasSnow depth="back" tone="light" density={0.65} className="opacity-90" />
            </motion.div>
          ) : null}
        </AnimatePresence>

        {/* Icon đối xứng bên trái với nút × — đổi mượt theo thông báo (loa) hoặc sự kiện mùa */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 z-20 grid size-6 -translate-y-1/2 place-items-center text-(--accent-on-primary) sm:left-4"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={current.id}
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.85 }}
              transition={{ duration: 0.3, ease: EASE }}
              className="grid place-items-center"
            >
              <BannerLeadingIcon item={current} />
            </motion.span>
          </AnimatePresence>
        </div>

        {/* Nội dung thông điệp căn đúng tâm — bấm trực tiếp để đi tới liên kết (nếu có) */}
        <div className="relative z-10 flex h-9 w-full items-center justify-center px-11 sm:px-14">
          <div className="relative flex min-w-0 max-w-3xl items-center justify-center overflow-hidden text-xs tracking-[0.015em] sm:text-[12.5px]">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={current.id}
                initial={reduceMotion ? { opacity: 0 } : { y: 8, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={reduceMotion ? { opacity: 0 } : { y: -8, opacity: 0 }}
                transition={{ duration: 0.42, ease: EASE }}
                className="flex min-w-0 max-w-full items-center justify-center"
              >
                {current.href.startsWith("/") ? (
                  <Link
                    href={current.href}
                    className="group/banner-link inline-flex max-w-full items-center justify-center py-1"
                  >
                    {textNode}
                  </Link>
                ) : current.href ? (
                  <a
                    href={current.href}
                    target="_blank"
                    rel="noreferrer"
                    className="group/banner-link inline-flex max-w-full items-center justify-center py-1"
                  >
                    {textNode}
                  </a>
                ) : (
                  <p className="inline-flex max-w-full items-center justify-center py-1">{textNode}</p>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        {/* Nút đóng đẩy sát mép phải toàn màn hình, giữ khoảng thở 12–16px không chạm lề */}
        <button
          type="button"
          onClick={handleDismiss}
          aria-label={t("dialog.close")}
          className="absolute right-3 top-1/2 z-20 grid size-6 -translate-y-1/2 cursor-pointer place-items-center text-[#FAF7F4]/55 transition-colors hover:text-[#FAF7F4] sm:right-4"
        >
          <X size={13} strokeWidth={1.6} />
        </button>
      </div>
    </MotionConfig>
  );
}
