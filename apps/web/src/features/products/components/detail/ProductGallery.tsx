'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import useEmblaCarousel from 'embla-carousel-react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'motion/react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';

const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Chuyển động zoom: vị trí con trỏ lưu bằng motion value (KHÔNG setState mỗi lần rê chuột → không re-render),
 * khung chọn và ảnh phóng to đuổi theo bằng spring trên `transform` (chạy GPU, không tính lại layout).
 * Bảng zoom / khung chọn chỉ hiện – ẩn bằng opacity.
 */
/** Bảng zoom hiện / ẩn: mờ dần + nhích nhẹ từ phía ảnh gốc (không dùng scale để ảnh giữ nét 1:1) */
const FADE_CLASS =
  'transition-[opacity,translate,visibility] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]';
const LENS_FADE_CLASS = 'transition-opacity duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]';
/** Spring đuổi theo con trỏ: trượt mượt, hơi trễ; giảm chấn trên mức tới hạn để không nảy / rung */
const FOLLOW_SPRING = { stiffness: 120, damping: 22, mass: 0.55 };

/**
 * Ảnh chính tỉ lệ dọc 4:5 (rộng/cao = 0.8), còn bảng zoom dạng hình vuông 1:1 gọn (~300px):
 * - Phóng ngang `ZOOM_X = 2`, phóng dọc `ZOOM_Y = 2.5` (giữ đúng tỉ lệ gốc 4:5 bên trong ô vuông, không cắt méo).
 * - Khung chọn trên ảnh chiếm `LENS_X = 1/2` ngang và `LENS_Y = 1/2.5` dọc → tự thành đúng ô vuông 1:1 khớp tuyệt đối.
 */
const ZOOM_X = 2;
const ZOOM_Y = 2.5;
const LENS_X = 1 / ZOOM_X;
const LENS_Y = 1 / ZOOM_Y;
/** Bảng zoom vuông nhỏ gọn nằm sát bên phải ảnh gốc (cách 6px) */
const ZOOM_PANEL_CLASS = 'w-[58%] max-w-[300px]';

const toPercent = (value: number) => `${value * 100}%`;
/** Vị trí góc trên-trái của khung chọn (tỉ lệ 0..1), giữ khung chọn nằm trọn trong ảnh */
const clampLens = (value: number, lens: number) => Math.min(Math.max(value - lens / 2, 0), 1 - lens);

interface ProductGalleryProps {
  galleryImages: string[];
  activeImageIndex: number;
  onActiveImageIndexChange: (index: number) => void;
  productName: string;
  imageAlt: string;
  defaultImageSrc: string;
  /** Ref tới khung ảnh chính — nguồn của hiệu ứng "bay vào giỏ" */
  imageFrameRef?: React.Ref<HTMLDivElement>;
  /** Ghim khi cuộn trang chi tiết (mặc định: true, modal preview: false) */
  isSticky?: boolean;
  /** Co giãn khớp chính xác chiều cao cột thông tin bên cạnh để đầu và đáy 2 khối thẳng hàng trong 1 màn */
  fillHeight?: boolean;
  /** Bật khung phóng to khi rê chuột desktop (mặc định: true, modal preview: false) */
  enableZoom?: boolean;
  /** Thu nhỏ nhẹ khoảng cách và layout khi nằm trong modal xem trước */
  compact?: boolean;
  /** Phần tử nổi ở góc trên bên phải trong khung ảnh chính (VD nút yêu thích) */
  topRightSlot?: React.ReactNode;
  className?: string;
}

/**
 * Bộ ảnh sản phẩm:
 * - Lần đầu: ảnh hé lộ như kéo tấm màn từ dưới lên.
 * - Đổi ảnh (thumbnail, chọn màu): ảnh mới mờ dần vào và thu từ 1.05 về 1 (cảm giác "đặt vải xuống").
 * - Khung viền thumbnail trượt theo ảnh đang chọn.
 * - Zoom (desktop, chuột): rê vào ảnh hiện khung chọn; bảng phóng to nằm BÊN NGOÀI bên phải (đè lên cột thông tin)
 *   để xem rõ đường thêu / chất vải mà không che ảnh gốc.
 * - Desktop: cả cụm ảnh ghim khi cuộn (sticky) cho tới hết cột bên phải (thông tin / đánh giá). `z-30` để bảng zoom
 *   (tràn sang cột phải) nằm trên avatar / ảnh đánh giá — sticky tạo lớp xếp chồng riêng nên z bên trong không đủ;
 *   bề rộng giới hạn theo chiều cao màn hình để ảnh + hàng thumbnail luôn vừa khung nhìn.
 */
export default function ProductGallery({
  galleryImages,
  activeImageIndex,
  onActiveImageIndexChange,
  productName,
  imageAlt,
  defaultImageSrc,
  imageFrameRef,
  isSticky = true,
  fillHeight = false,
  enableZoom = true,
  compact = false,
  topRightSlot,
  className,
}: ProductGalleryProps) {
  const t = useTranslations('Product.gallery');
  const currentSrc = galleryImages[activeImageIndex] || defaultImageSrc;
  const reduceMotion = useReducedMotion();
  // Chỉ bật / tắt zoom mới re-render; vị trí con trỏ đi qua motion value
  const [isZooming, setIsZooming] = useState(false);
  // Khung ảnh đo một lần khi rê vào (tránh getBoundingClientRect + matchMedia ở mọi pointermove)
  const frameRectRef = useRef<DOMRect | null>(null);

  // Thanh ảnh thu nhỏ dạng slide trượt (Embla Carousel) — hiển thị đúng tối đa 5 ảnh, trượt gọn từng ảnh
  const [thumbViewportRef, thumbEmblaApi] = useEmblaCarousel({
    align: 'start',
    containScroll: 'trimSnaps',
    slidesToScroll: 1,
  });
  const [thumbNav, setThumbNav] = useState({ prev: false, next: false });

  useEffect(() => {
    if (!thumbEmblaApi) return;
    const syncNav = () => {
      setThumbNav({
        prev: thumbEmblaApi.canScrollPrev(),
        next: thumbEmblaApi.canScrollNext(),
      });
    };
    thumbEmblaApi.on('select', syncNav);
    thumbEmblaApi.on('reInit', syncNav);
    // Đọc trạng thái ban đầu qua callback rAF để không gọi setState đồng bộ trong effect
    const rafId = window.requestAnimationFrame(syncNav);
    return () => {
      window.cancelAnimationFrame(rafId);
      thumbEmblaApi.off('select', syncNav);
      thumbEmblaApi.off('reInit', syncNav);
    };
  }, [thumbEmblaApi]);

  useEffect(() => {
    if (!thumbEmblaApi) return;
    thumbEmblaApi.scrollTo(activeImageIndex);
  }, [thumbEmblaApi, activeImageIndex]);

  // Vị trí giữ lại sau khi rời chuột để khung chọn / bảng zoom mờ dần tại chỗ (không nhảy về góc)
  const pointX = useMotionValue(0.3);
  const pointY = useMotionValue(0.3);
  const springX = useSpring(pointX, FOLLOW_SPRING);
  const springY = useSpring(pointY, FOLLOW_SPRING);
  const followX = reduceMotion ? pointX : springX;
  const followY = reduceMotion ? pointY : springY;
  // Khung chọn rộng LENS_X × cao LENS_Y khung ảnh → dịch theo phần trăm kích thước của chính khung chọn
  const lensX = useTransform(followX, (v) => toPercent(v * ZOOM_X));
  const lensY = useTransform(followY, (v) => toPercent(v * ZOOM_Y));
  // Ảnh phóng rộng ZOOM_X × cao ZOOM_Y bảng zoom → dịch -v lần kích thước của chính ảnh phóng
  const zoomX = useTransform(followX, (v) => toPercent(-v));
  const zoomY = useTransform(followY, (v) => toPercent(-v));

  const updatePoint = (event: React.PointerEvent<HTMLDivElement>, rect: DOMRect) => {
    pointX.set(clampLens((event.clientX - rect.left) / rect.width, LENS_X));
    pointY.set(clampLens((event.clientY - rect.top) / rect.height, LENS_Y));
  };

  /** Chỉ zoom bằng chuột trên desktop — rê vào: đo khung, đặt khung chọn ngay tại con trỏ (không trượt từ chỗ cũ) */
  const handlePointerEnter = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse' || !window.matchMedia('(min-width: 768px)').matches) return;
    const rect = event.currentTarget.getBoundingClientRect();
    frameRectRef.current = rect;
    updatePoint(event, rect);
    springX.jump(pointX.get());
    springY.jump(pointY.get());
    setIsZooming(true);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!frameRectRef.current) {
      handlePointerEnter(event);
      return;
    }
    updatePoint(event, frameRectRef.current);
  };

  const handlePointerLeave = () => {
    frameRectRef.current = null;
    setIsZooming(false);
  };

  return (
    <div
      className={cn(
        "min-w-0 w-full",
        fillHeight && "flex flex-col lg:h-full",
        isSticky &&
          !fillHeight &&
          "lg:sticky lg:top-[calc(var(--site-header-h)_+_3.25rem)] lg:z-20 lg:w-[min(460px,calc((100dvh_-_var(--site-header-h)_-_13.5rem)_*_0.8_+_3rem))] lg:self-start",
        className
      )}
    >
      {/* Lớp ngoài KHÔNG cắt: clip-path của hiệu ứng mở màn sẽ cắt mất bảng zoom nằm bên ngoài khung ảnh */}
      <div className={cn("relative z-20", fillHeight && "lg:flex lg:min-h-0 lg:flex-1 lg:flex-col")}>
        <motion.div
          ref={imageFrameRef}
          className={cn(
            "group relative bg-[var(--bg-card)]",
            compact || fillHeight ? "px-3 sm:px-4" : "px-4 sm:px-6",
            fillHeight && "lg:flex lg:min-h-0 lg:flex-1 lg:flex-col"
          )}
          initial={{ clipPath: 'inset(100% 0% 0% 0%)' }}
          animate={{ clipPath: 'inset(0% 0% 0% 0%)' }}
          transition={{ duration: 1.2, ease: EASE }}
        >
          {/* Bọc ngoài để nút góc trên phải nằm CÙNG CẤP (không phải con) với vùng lắng nghe zoom —
              nhờ vậy rê chuột lên nút tim / giỏ hàng chỉ gửi 1 pointerleave sạch, không bị pointermove nổi bọt làm giật lens */}
          <div
            className={cn(
              "relative aspect-[4/5] w-full overflow-hidden bg-[var(--bg-secondary)]",
              fillHeight && "lg:aspect-auto lg:min-h-[420px] lg:flex-1"
            )}
          >
            <div
              className={cn("absolute inset-0", enableZoom && isZooming && "cursor-crosshair")}
              onPointerEnter={enableZoom ? handlePointerEnter : undefined}
              onPointerMove={enableZoom ? handlePointerMove : undefined}
              onPointerLeave={enableZoom ? handlePointerLeave : undefined}
            >
              <AnimatePresence initial={false} mode="popLayout">
                <motion.div
                  key={currentSrc}
                  className="absolute inset-0"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.45, ease: EASE }}
                >
                  <Image
                    src={currentSrc}
                    alt={imageAlt}
                    fill
                    unoptimized
                    loading="eager"
                    sizes="(max-width: 1024px) 100vw, 560px"
                    className="object-cover"
                  />
                </motion.div>
              </AnimatePresence>

              {/* Khung chọn vùng đang phóng to — trượt êm theo con trỏ, mờ dần khi vào / ra */}
              {enableZoom && (
                <motion.div
                  aria-hidden="true"
                  className={`pointer-events-none absolute left-0 top-0 z-[5] hidden border border-[var(--primary-color)]/55 bg-white/20 md:block ${LENS_FADE_CLASS} ${
                    isZooming ? 'opacity-100' : 'opacity-0'
                  }`}
                  style={{ x: lensX, y: lensY, width: toPercent(LENS_X), height: toPercent(LENS_Y) }}
                />
              )}
            </div>

            {/* Nút nổi góc trên phải (giỏ hàng + yêu thích) nằm độc lập trên lớp zoom */}
            {topRightSlot ? (
              <div className="absolute right-2.5 top-2.5 z-10">{topRightSlot}</div>
            ) : null}
          </div>
        </motion.div>

        {/* Bảng phóng to vuông gọn sát bên phải ảnh gốc (cách 6px).
            Dùng unoptimized để giữ đúng độ phân giải gốc (không qua bước nén lại WebP q=75 của Next). */}
        {enableZoom && (
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute left-full top-0 z-40 ml-1.5 hidden aspect-square ${ZOOM_PANEL_CLASS} overflow-hidden border-[3px] border-[var(--bg-card)] bg-[var(--bg-card)] outline outline-1 outline-[var(--border)] shadow-[0_20px_50px_-24px_rgba(42,10,18,0.32)] md:block ${FADE_CLASS} ${
              isZooming ? 'visible translate-x-0 opacity-100' : 'invisible -translate-x-1.5 opacity-0'
            }`}
          >
            <motion.div
              className="absolute left-0 top-0"
              style={{ x: zoomX, y: zoomY, width: toPercent(ZOOM_X), height: toPercent(ZOOM_Y) }}
            >
              <Image src={currentSrc} alt="" fill unoptimized sizes="1200px" loading="eager" className="object-cover" />
            </motion.div>
          </div>
        )}
      </div>

      {/* Dải ảnh thu nhỏ dạng slide trượt: hiển thị tối đa 5 ảnh cùng lúc, ảnh thứ 6 trở đi ẩn để trượt */}
      {galleryImages.length > 1 ? (
        <div className={cn("relative shrink-0", compact ? "mt-2.5" : "mt-3")}>
          <div ref={thumbViewportRef} className="overflow-hidden">
            <div className="flex gap-2">
              {galleryImages.map((image, index) => {
                const isActive = activeImageIndex === index;
                return (
                  <button
                    key={`${image}-${index}`}
                    type="button"
                    onClick={() => onActiveImageIndexChange(index)}
                    aria-label={`${productName} ${index + 1}`}
                    aria-current={isActive}
                    className={cn(
                      "group/thumb relative aspect-square shrink-0 grow-0 basis-[calc((100%_-_2rem)_/_5)] cursor-pointer overflow-hidden bg-[var(--bg-secondary)] transition-colors",
                      isActive
                        ? "border-2 border-[var(--primary-color)]"
                        : "border border-transparent hover:border-[var(--border)]"
                    )}
                  >
                    <Image
                      src={image}
                      alt=""
                      fill
                      unoptimized
                      sizes="100px"
                      className={cn(
                        "object-cover transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/thumb:scale-105",
                        isActive ? "opacity-100" : "opacity-65 group-hover/thumb:opacity-100"
                      )}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {thumbNav.prev ? (
            <button
              type="button"
              onClick={() => thumbEmblaApi?.scrollPrev()}
              aria-label={t('previous')}
              className="absolute left-1 top-1/2 z-10 grid size-7 -translate-y-1/2 cursor-pointer place-items-center rounded-full border border-[var(--border)] bg-[var(--bg-card)]/95 text-[var(--text-main)] shadow-sm transition-colors hover:border-[var(--primary-color)] hover:text-[var(--primary-ink)]"
            >
              <ChevronLeft size={15} strokeWidth={1.8} />
            </button>
          ) : null}

          {thumbNav.next ? (
            <button
              type="button"
              onClick={() => thumbEmblaApi?.scrollNext()}
              aria-label={t('next')}
              className="absolute right-1 top-1/2 z-10 grid size-7 -translate-y-1/2 cursor-pointer place-items-center rounded-full border border-[var(--border)] bg-[var(--bg-card)]/95 text-[var(--text-main)] shadow-sm transition-colors hover:border-[var(--primary-color)] hover:text-[var(--primary-ink)]"
            >
              <ChevronRight size={15} strokeWidth={1.8} />
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
