'use client';

import { useId, useState } from 'react';
import { cn } from '@/lib/utils';

const CAP_TONES = {
  /** Tuyết trắng ánh xanh băng rất nhạt — nổi trên khối nền tối / viền đậm */
  light: {
    top: '#F5FAFF',
    bottom: '#DCEBF9',
    shadow: 'drop-shadow(0 2px 5px rgba(186, 218, 247, 0.35))',
    frostTint: 'rgba(230, 243, 255, 0.22)',
    frostSpark: 'rgba(255, 255, 255, 0.45)',
  },
  /** Tuyết ánh lam bạc đậm hơn chút — dễ thấy trên thẻ / thanh nền sáng của storefront */
  icy: {
    top: '#FFFFFF',
    bottom: '#CBE0F4',
    shadow: 'drop-shadow(0 2px 4px rgba(110, 152, 194, 0.28))',
    frostTint: 'rgba(180, 212, 240, 0.24)',
    frostSpark: 'rgba(255, 255, 255, 0.7)',
  },
} as const;

type SnowCapTone = keyof typeof CAP_TONES;

interface SnowCapProps {
  /** Tông màu tuyết đọng & sương băng (`light` cho nền tối, `icy` cho nền sáng). */
  tone?: SnowCapTone;
  /** Hiển thị lớp sương băng (frost) mờ ở 2 góc dưới khối cha. Mặc định `true`. */
  showFrost?: boolean;
  /** Độ cao dải tuyết đọng phía trên (px). Mặc định `10`. */
  capHeight?: number;
  className?: string;
}

/**
 * Lớp trang trí tuyết đọng ở mép trên + sương băng nhẹ ở hai góc dưới của một khối (card, ô tìm kiếm, banner...).
 * Khối cha cần đặt `relative` (và nên có `overflow-visible` để tuyết đọng vồng nhẹ trên mép trên; phần sương băng tự bám `inset-0 rounded-[inherit]`).
 *
 * Chỉ tan dần khi người dùng **bấm trực tiếp** vào dải tuyết đọng; phần thân khối cha không bị chặn thao tác (`pointer-events-none`).
 */
export function SnowCap({ tone = 'light', showFrost = true, capHeight = 10, className }: SnowCapProps) {
  const [melted, setMelted] = useState(false);
  const gradientId = useId();
  const palette = CAP_TONES[tone];

  return (
    <div className={cn('pointer-events-none absolute inset-0 rounded-[inherit] motion-reduce:hidden', className)}>
      {/* Dải tuyết đọng ôm dọc cạnh trên — chỉ vùng này nhận click để làm tan dần */}
      <button
        type="button"
        aria-label="Làm tan lớp tuyết đọng"
        aria-pressed={melted}
        disabled={melted}
        onClick={() => setMelted(true)}
        style={{
          height: capHeight,
          top: -Math.round(capHeight * 0.65),
          filter: palette.shadow,
        }}
        className={cn(
          'pointer-events-auto absolute inset-x-3 z-20 block cursor-pointer origin-bottom border-0 bg-transparent p-0 transition-all duration-1000 ease-out focus-visible:outline-none',
          melted ? 'pointer-events-none scale-y-0 opacity-0' : 'scale-y-100 opacity-100 hover:brightness-105',
        )}
      >
        <svg viewBox="0 0 400 18" preserveAspectRatio="none" className="block size-full" aria-hidden="true">
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={palette.top} />
              <stop offset="100%" stopColor={palette.bottom} />
            </linearGradient>
          </defs>
          {/* Hình dải tuyết vồng nhẹ, mềm hai đầu bo theo góc khung */}
          <path
            d="M 4 18 C 12 7, 36 4, 76 5 C 122 6, 152 2, 206 4 C 258 6, 294 2, 342 5 C 374 7, 390 10, 396 18 Z"
            fill={`url(#${gradientId})`}
          />
        </svg>
      </button>

      {/* Lớp sương băng (frost) mịn ở 2 góc dưới — bám bo góc của khối cha */}
      {showFrost ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
        >
          {/* Góc dưới trái */}
          <span
            className="absolute bottom-0 left-0 h-16 w-28"
            style={{
              background: `radial-gradient(ellipse at 0% 100%, ${palette.frostTint} 0%, transparent 72%)`,
            }}
          />
          {/* Góc dưới phải (đậm hơn chút giống hiệu ứng mẫu) */}
          <span
            className="absolute right-0 bottom-0 h-20 w-40"
            style={{
              background: `radial-gradient(ellipse at 100% 100%, ${palette.frostTint} 0%, transparent 72%), repeating-radial-gradient(circle at 96% 92%, ${palette.frostSpark} 0 1px, transparent 1px 7px)`,
              maskImage: 'radial-gradient(ellipse at 100% 100%, black 0%, transparent 70%)',
              WebkitMaskImage: 'radial-gradient(ellipse at 100% 100%, black 0%, transparent 70%)',
            }}
          />
        </div>
      ) : null}
    </div>
  );
}
