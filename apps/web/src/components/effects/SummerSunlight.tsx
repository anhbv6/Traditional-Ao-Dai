'use client';

import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';

type SummerDepth = 'all' | 'back' | 'front';
type SummerTone = 'auto' | 'sunlight' | 'firefly';

interface SummerSunlightProps {
  /**
   * Giữ API tương thích với `FallingPetals`, `FallingLeaves`, `FallingSnow`:
   * - `back`: vẽ dải nắng lọc qua kẽ lá + hạt bụi nắng / đom đóm tầng xa & giữa (nằm SAU nội dung).
   * - `front`: chỉ vẽ vài hạt bụi nắng / đom đóm tầng gần bay nhẹ phía trước nội dung & ảnh.
   * - `all` (mặc định): vẽ đủ dải nắng + 3 tầng hạt trong một canvas duy nhất.
   */
  depth?: SummerDepth;
  /**
   * - `auto` (mặc định): nền sáng → nắng lọc qua tán lá + bụi nắng; dark mode → đom đóm đêm hè vùng cao.
   * - `sunlight`: luôn hiển thị nắng sớm & bụi nắng ấm.
   * - `firefly`: luôn hiển thị đom đóm đêm hè (hợp cho banner ảnh tối).
   */
  tone?: SummerTone;
  /** Hệ số mật độ hạt (1 = mặc định thưa thoáng). */
  density?: number;
  className?: string;
}

interface SunShaft {
  /** Vị trí tương đối theo chiều rộng (0..1) ở mép trên */
  anchorX: number;
  /** Bề rộng tương đối của vệt nắng */
  widthRatio: number;
  /** Độ nghiêng (radian, nắng sớm đổ xiên từ trên trái xuống phải) */
  tilt: number;
  /** Nhịp lay nhẹ như tán lá ngoài hiên đung đưa trong gió */
  swayAmp: number;
  swayFreq: number;
  swayPhase: number;
  pulseFreq: number;
  pulsePhase: number;
  baseAlpha: number;
}

interface Mote {
  x: number;
  y: number;
  /** Kích thước hiển thị (px) */
  size: number;
  /** Tốc độ trôi chậm trong không khí */
  vx: number;
  vy: number;
  /** Lượn lờ tự do 2 trục để hạt không rơi thẳng đều */
  driftAmpX: number;
  driftAmpY: number;
  driftFreqX: number;
  driftFreqY: number;
  phaseX: number;
  phaseY: number;
  /** Nhịp sáng/tắt dịu (nhất là cho đom đóm đêm hè) */
  glowFreq: number;
  glowPhase: number;
  baseOpacity: number;
  tier: 0 | 1 | 2;
  /** Chọn biến thể ấm hay dịu trong bộ sprite */
  variant: 0 | 1;
}

const SUN_SHAFTS: readonly SunShaft[] = [
  { anchorX: 0.14, widthRatio: 0.16, tilt: 0.36, swayAmp: 26, swayFreq: 0.19, swayPhase: 0.4, pulseFreq: 0.24, pulsePhase: 0.2, baseAlpha: 0.13 },
  { anchorX: 0.34, widthRatio: 0.11, tilt: 0.34, swayAmp: 20, swayFreq: 0.23, swayPhase: 2.1, pulseFreq: 0.31, pulsePhase: 1.7, baseAlpha: 0.1 },
  { anchorX: 0.56, widthRatio: 0.18, tilt: 0.38, swayAmp: 30, swayFreq: 0.16, swayPhase: 4.0, pulseFreq: 0.21, pulsePhase: 3.4, baseAlpha: 0.11 },
  { anchorX: 0.78, widthRatio: 0.12, tilt: 0.35, swayAmp: 18, swayFreq: 0.25, swayPhase: 5.2, pulseFreq: 0.28, pulsePhase: 4.8, baseAlpha: 0.08 },
];

function resolveFireflyMode(tone: SummerTone): boolean {
  if (tone === 'firefly') return true;
  if (tone === 'sunlight') return false;
  return typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
}

/**
 * Vẽ sẵn sprite hạt sáng mềm (offscreen canvas) để mỗi frame chỉ `drawImage`,
 * tránh tạo `radialGradient` liên tục trong vòng lặp 60fps.
 */
function createGlowSprite(coreColor: string, midColor: string, haloColor: string): HTMLCanvasElement {
  const size = 48;
  const half = size / 2;
  const offscreen = document.createElement('canvas');
  offscreen.width = size;
  offscreen.height = size;
  const ctx = offscreen.getContext('2d');
  if (!ctx) return offscreen;

  const grad = ctx.createRadialGradient(half, half, 0.5, half, half, half);
  grad.addColorStop(0, coreColor);
  grad.addColorStop(0.24, midColor);
  grad.addColorStop(0.55, haloColor);
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return offscreen;
}

function createMote(width: number, height: number, depth: SummerDepth): Mote {
  const roll = Math.random();
  let tier: 0 | 1 | 2;
  if (depth === 'back') {
    tier = roll < 0.55 ? 0 : 1;
  } else if (depth === 'front') {
    tier = 2;
  } else {
    tier = roll < 0.48 ? 0 : roll < 0.84 ? 1 : 2;
  }

  const size =
    tier === 0 ? 5 + Math.random() * 3.5 : tier === 1 ? 8 + Math.random() * 4.5 : 12 + Math.random() * 6;
  const baseOpacity =
    tier === 0 ? 0.36 + Math.random() * 0.22 : tier === 1 ? 0.54 + Math.random() * 0.24 : 0.68 + Math.random() * 0.22;

  return {
    x: Math.random() * width,
    y: Math.random() * height,
    size,
    /* Trôi ngang rất nhẹ theo gió hè + đối lưu hơi dâng lên trên */
    vx: -3 + Math.random() * 8,
    vy: -6 + Math.random() * 8,
    driftAmpX: tier === 0 ? 6 + Math.random() * 8 : 10 + Math.random() * 14,
    driftAmpY: tier === 0 ? 5 + Math.random() * 7 : 8 + Math.random() * 11,
    driftFreqX: 0.22 + Math.random() * 0.32,
    driftFreqY: 0.28 + Math.random() * 0.36,
    phaseX: Math.random() * Math.PI * 2,
    phaseY: Math.random() * Math.PI * 2,
    glowFreq: 0.45 + Math.random() * 0.65,
    glowPhase: Math.random() * Math.PI * 2,
    baseOpacity,
    tier,
    variant: Math.random() < 0.55 ? 0 : 1,
  };
}

/** Vẽ các dải nắng lọc qua kẽ lá nghiêng mềm, đung đưa chậm (chỉ vẽ ở tầng `back` hoặc `all`). */
function drawSunShafts(ctx: CanvasRenderingContext2D, width: number, height: number, elapsed: number) {
  const diagLen = Math.hypot(width, height) * 1.15;

  for (const shaft of SUN_SHAFTS) {
    const sway = Math.sin(elapsed * shaft.swayFreq + shaft.swayPhase) * shaft.swayAmp;
    const pulse = 0.78 + 0.22 * Math.sin(elapsed * shaft.pulseFreq + shaft.pulsePhase);
    const alpha = shaft.baseAlpha * pulse;
    const beamW = Math.max(70, width * shaft.widthRatio);
    const topX = width * shaft.anchorX + sway;

    ctx.save();
    ctx.translate(topX, -height * 0.12);
    ctx.rotate(shaft.tilt);

    /* Gradient ngang tạo biên sáng mờ mềm như nắng lọt qua tán lá, không sắc cạnh */
    const horizGrad = ctx.createLinearGradient(-beamW / 2, 0, beamW / 2, 0);
    horizGrad.addColorStop(0, 'rgba(255, 240, 200, 0)');
    horizGrad.addColorStop(0.28, `rgba(255, 238, 194, ${(alpha * 0.55).toFixed(4)})`);
    horizGrad.addColorStop(0.5, `rgba(255, 246, 218, ${alpha.toFixed(4)})`);
    horizGrad.addColorStop(0.72, `rgba(255, 236, 190, ${(alpha * 0.5).toFixed(4)})`);
    horizGrad.addColorStop(1, 'rgba(255, 240, 200, 0)');

    ctx.fillStyle = horizGrad;
    ctx.fillRect(-beamW / 2, 0, beamW, diagLen);

    /* Tạo độ mờ dần về phía cuối chùm sáng bằng mask đơn giản (không cần offscreen phụ) */
    ctx.restore();
  }

  /* Làm dịu nhẹ phần đáy để vệt nắng tan dần vào nền trang, không bị cắt ngang mép dưới */
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  const bottomFade = ctx.createLinearGradient(0, height * 0.55, 0, height);
  bottomFade.addColorStop(0, 'rgba(0, 0, 0, 0)');
  bottomFade.addColorStop(1, 'rgba(0, 0, 0, 0.92)');
  ctx.fillStyle = bottomFade;
  ctx.fillRect(0, height * 0.55, width, height * 0.45);
  ctx.restore();
}

/**
 * Hiệu ứng mùa hạ trên `<canvas>` (60fps, tự tạm dừng khi khuất màn hình hoặc bật "giảm chuyển động"):
 * - Nền sáng: nắng sớm lọc qua kẽ lá lay nhẹ + bụi nắng vàng mật trôi chậm.
 * - Nền tối (dark mode / `tone="firefly"`): đom đóm đêm hè vùng cao nhấp nháy dịu theo nhịp thở tự nhiên.
 */
export function SummerSunlight({
  depth = 'all',
  tone = 'auto',
  density = 1,
  className,
}: SummerSunlightProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    /* Sprite bụi nắng (tông vàng mật & kem nắng dịu, đủ nổi nhẹ trên nền sáng mà không gắt) */
    const sunSprites = [
      createGlowSprite('rgba(232, 186, 98, 0.9)', 'rgba(238, 198, 118, 0.42)', 'rgba(245, 218, 152, 0.14)'),
      createGlowSprite('rgba(216, 166, 84, 0.85)', 'rgba(230, 188, 112, 0.36)', 'rgba(242, 212, 148, 0.1)'),
    ] as const;

    /* Sprite đom đóm đêm hè (tâm trắng ngà, quầng vàng chanh ấm — tránh xanh neon giả tạo) */
    const fireflySprites = [
      createGlowSprite('rgba(255, 253, 232, 0.98)', 'rgba(246, 230, 138, 0.58)', 'rgba(222, 206, 102, 0.16)'),
      createGlowSprite('rgba(255, 248, 220, 0.95)', 'rgba(242, 212, 120, 0.52)', 'rgba(216, 184, 92, 0.14)'),
    ] as const;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let motes: Mote[] = [];
    let rafId = 0;
    let isVisible = true;
    let lastTime = performance.now();
    let elapsed = 0;

    const syncSize = () => {
      const rect = container.getBoundingClientRect();
      const nextW = Math.max(1, Math.round(rect.width));
      const nextH = Math.max(1, Math.round(rect.height));
      if (nextW === width && nextH === height) return;

      width = nextW;
      height = nextH;
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const isMobile = width < 640;
      const ratio = depth === 'front' ? 0.25 : depth === 'back' ? 0.75 : 1;
      const rawCount = Math.round(((width * height) / 22000) * density * ratio);
      const minCount = depth === 'front' ? (isMobile ? 4 : 7) : isMobile ? 12 : 24;
      const maxCount = depth === 'front' ? (isMobile ? 9 : 16) : isMobile ? 24 : 48;
      const targetCount = Math.max(minCount, Math.min(maxCount, rawCount));

      if (motes.length === 0) {
        motes = Array.from({ length: targetCount }, () => createMote(width, height, depth));
      } else if (motes.length < targetCount) {
        while (motes.length < targetCount) {
          motes.push(createMote(width, height, depth));
        }
      } else {
        motes.length = targetCount;
      }
    };

    syncSize();

    const resizeObserver = new ResizeObserver(syncSize);
    resizeObserver.observe(container);

    const intersectionObserver = new IntersectionObserver(
      ([entry]) => {
        isVisible = entry.isIntersecting;
        if (isVisible) lastTime = performance.now();
      },
      { threshold: 0.01 },
    );
    intersectionObserver.observe(container);

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      if (!isVisible || width === 0 || height === 0) return;

      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      const isFirefly = resolveFireflyMode(tone);
      ctx.clearRect(0, 0, width, height);

      /* 1. Dải nắng lọc qua tán lá (chỉ ở chế độ sáng và không vẽ trên lớp front để tránh mờ chữ) */
      if (!isFirefly && depth !== 'front') {
        drawSunShafts(ctx, width, height, elapsed);
      }

      /* 2. Hạt bụi nắng / đom đóm trôi lơ lửng */
      const activeSprites = isFirefly ? fireflySprites : sunSprites;
      const prevComposite = ctx.globalCompositeOperation;
      if (isFirefly) {
        ctx.globalCompositeOperation = 'lighter';
      }

      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        /* Đom đóm bay thưa hơn bụi nắng một chút để giữ không khí tĩnh lặng */
        if (isFirefly && i % 3 === 2) continue;

        const driftX = Math.sin(elapsed * m.driftFreqX + m.phaseX) * m.driftAmpX;
        const driftY = Math.cos(elapsed * m.driftFreqY + m.phaseY) * m.driftAmpY;

        m.x += (m.vx + driftX) * dt;
        m.y += (m.vy + driftY) * dt;

        /* Bọc nhẹ quanh 4 mép để mật độ luôn đều, không bị gom góc */
        const pad = m.size + 12;
        if (m.x < -pad) m.x = width + pad;
        else if (m.x > width + pad) m.x = -pad;
        if (m.y < -pad) m.y = height + pad;
        else if (m.y > height + pad) m.y = -pad;

        /* Mờ dần gần 4 mép để hạt không xuất hiện/biến mất đột ngột */
        const edgeX = Math.min(1, Math.min(m.x, width - m.x) / 48);
        const edgeY = Math.min(1, Math.min(m.y, height - m.y) / 48);
        const edgeFade = Math.max(0, Math.min(edgeX, edgeY));
        if (edgeFade <= 0.01) continue;

        let glowFactor: number;
        if (isFirefly) {
          /* Nhịp thở đom đóm: có khoảng nghỉ tối rồi sáng dịu lên dần, không chớp đều máy móc */
          const wave = Math.sin(elapsed * m.glowFreq + m.glowPhase);
          glowFactor = wave > 0 ? Math.pow(wave, 2.2) : 0.06;
        } else {
          /* Bụi nắng lấp lánh rất nhẹ khi xoay mặt đón sáng */
          glowFactor = 0.55 + 0.45 * Math.sin(elapsed * m.glowFreq + m.glowPhase);
        }

        const alpha = m.baseOpacity * glowFactor * edgeFade;
        if (alpha <= 0.015) continue;

        const drawSize = isFirefly ? m.size * (0.95 + glowFactor * 0.45) : m.size;
        const sprite = activeSprites[m.variant];

        ctx.globalAlpha = alpha;
        ctx.drawImage(sprite, m.x - drawSize / 2, m.y - drawSize / 2, drawSize, drawSize);
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = prevComposite;
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
    };
  }, [depth, density, tone]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={cn('pointer-events-none absolute inset-0 overflow-hidden motion-reduce:hidden', className)}
    >
      <canvas ref={canvasRef} className="block size-full" />
    </div>
  );
}
