'use client';

import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';

type TetDepth = 'all' | 'back' | 'front';

interface TetBlossomsProps {
  /**
   * Giữ API tương thích với bộ hiệu ứng mùa:
   * - `back` (mặc định): tầng xa + giữa, nằm SAU nội dung.
   * - `front`: tầng gần (cánh lớn, mảnh vàng quỳ rõ hơn), nằm TRƯỚC nội dung.
   * - `all`: vẽ đủ 3 tầng trong một canvas duy nhất.
   */
  depth?: TetDepth;
  /** Hệ số mật độ (1 = mặc định vừa mắt). */
  density?: number;
  className?: string;
}

type TetParticleKind = 'peach' | 'apricot' | 'gold';

interface TetParticle {
  kind: TetParticleKind;
  x: number;
  y: number;
  size: number;
  vy: number;
  vx: number;
  swayAmp: number;
  swayFreq: number;
  swayPhase: number;
  secondaryFreq: number;
  secondaryPhase: number;
  baseAngle: number;
  rockAmp: number;
  flipPhase: number;
  flipSpeed: number;
  bendPhase: number;
  bendSpeed: number;
  opacity: number;
  spriteIndex: number;
}

/** Bảng màu đào thắm Tết (đậm và rực ấm hơn đào phai mùa xuân) */
const PEACH_PALETTES = [
  { base: '#A81F44', mid: '#DF587B', tip: '#FCD5E0', vein: 'rgba(148, 28, 60, 0.2)', edge: 'rgba(255, 232, 238, 0.65)' },
  { base: '#BE2E52', mid: '#EA7494', tip: '#FFE4EC', vein: 'rgba(164, 42, 74, 0.18)', edge: 'rgba(255, 240, 244, 0.7)' },
] as const;

/** Bảng màu mai vàng ấm (tông vàng mật thanh lịch, tránh vàng neon chói) */
const APRICOT_PALETTES = [
  { base: '#BA7A0E', mid: '#E8B838', tip: '#FCF0B4', vein: 'rgba(154, 96, 12, 0.2)', edge: 'rgba(255, 248, 214, 0.72)' },
  { base: '#CA8E1B', mid: '#F0C854', tip: '#FFF5CA', vein: 'rgba(164, 110, 18, 0.18)', edge: 'rgba(255, 250, 224, 0.72)' },
] as const;

/** Vẽ cánh đào thắm (có khía mềm đặc trưng ở đỉnh). */
function tracePeachPath(ctx: CanvasRenderingContext2D, r: number, slant: number) {
  ctx.beginPath();
  ctx.moveTo(0, r * 0.9);
  ctx.bezierCurveTo(-r * 0.7, r * 0.54, -r * 0.86, -r * 0.34, -r * (0.28 - slant), -r * 0.86);
  ctx.bezierCurveTo(-r * 0.12, -r * 0.98, -r * 0.05, -r * 0.8, 0, -r * 0.68);
  ctx.bezierCurveTo(r * 0.05, -r * 0.8, r * 0.12, -r * 0.98, r * (0.28 + slant), -r * 0.86);
  ctx.bezierCurveTo(r * 0.86, -r * 0.34, r * 0.7, r * 0.54, 0, r * 0.9);
  ctx.closePath();
}

/** Vẽ cánh mai vàng (bầu tròn mềm ở đầu, thuôn gọn dần về cuống). */
function traceApricotPath(ctx: CanvasRenderingContext2D, r: number, slant: number) {
  ctx.beginPath();
  ctx.moveTo(0, r * 0.88);
  ctx.bezierCurveTo(-r * 0.44, r * 0.44, -r * 0.82, -r * 0.16, -r * (0.58 - slant), -r * 0.68);
  ctx.bezierCurveTo(-r * 0.36, -r * 1.0, r * 0.36, -r * 1.0, r * (0.58 + slant), -r * 0.68);
  ctx.bezierCurveTo(r * 0.82, -r * 0.16, r * 0.44, r * 0.44, 0, r * 0.88);
  ctx.closePath();
}

/** Vẽ bộ sprite cánh đào thắm & mai vàng độ phân giải cao (offscreen canvas 96×96). */
function createFlowerSprites(kind: 'peach' | 'apricot'): HTMLCanvasElement[] {
  const sprites: HTMLCanvasElement[] = [];
  const palettes = kind === 'peach' ? PEACH_PALETTES : APRICOT_PALETTES;
  const slants = [0, 0.08] as const;
  const canvasSize = 96;
  const half = canvasSize / 2;
  const r = 38;

  for (const palette of palettes) {
    for (const slant of slants) {
      const offscreen = document.createElement('canvas');
      offscreen.width = canvasSize;
      offscreen.height = canvasSize;
      const ctx = offscreen.getContext('2d');
      if (!ctx) continue;

      ctx.save();
      ctx.translate(half, half);

      const trace = () => {
        if (kind === 'peach') tracePeachPath(ctx, r, slant);
        else traceApricotPath(ctx, r, slant);
      };

      /* 1. Thân cánh với gradient từ gốc đậm → thân ấm → mép sáng */
      trace();
      const fillGrad = ctx.createRadialGradient(0, r * 0.72, r * 0.08, 0, 0, r * 1.65);
      fillGrad.addColorStop(0, palette.base);
      fillGrad.addColorStop(0.42, palette.mid);
      fillGrad.addColorStop(0.84, palette.tip);
      fillGrad.addColorStop(1, palette.edge);
      ctx.fillStyle = fillGrad;
      ctx.fill();

      /* 2. Ánh cong mềm + 3 đường gân mảnh bên trong cánh */
      ctx.save();
      ctx.clip();

      const sheen = ctx.createRadialGradient(-r * 0.16, -r * 0.16, 1, -r * 0.1, -r * 0.1, r * 0.92);
      sheen.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
      sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = sheen;
      ctx.fillRect(-half, -half, canvasSize, canvasSize);

      ctx.strokeStyle = palette.vein;
      ctx.lineCap = 'round';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.82);
      ctx.quadraticCurveTo(-r * 0.03, r * 0.08, 0, -r * 0.54);
      ctx.stroke();

      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.68);
      ctx.quadraticCurveTo(-r * 0.24, r * 0.12, -r * 0.32, -r * 0.42);
      ctx.moveTo(0, r * 0.68);
      ctx.quadraticCurveTo(r * 0.24, r * 0.12, r * 0.32, -r * 0.42);
      ctx.stroke();

      ctx.restore();

      /* 3. Viền mảnh tạo độ trong */
      trace();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = 0.85;
      ctx.stroke();

      ctx.restore();
      sprites.push(offscreen);
    }
  }

  return sprites;
}

/**
 * Vẽ 3 hình mảnh vàng quỳ (gold leaf) bất đối xứng như lá vàng dập thủ công trên giấy dó.
 * Mỗi biến thể có 2 trạng thái sáng (`bright`) và trầm (`warm`) để pha theo góc lật 3D.
 */
function createGoldLeafSprites(): { bright: HTMLCanvasElement[]; warm: HTMLCanvasElement[] } {
  const shapes: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
    [
      [-0.78, -0.32],
      [-0.12, -0.84],
      [0.72, -0.46],
      [0.86, 0.28],
      [0.14, 0.82],
      [-0.68, 0.46],
    ],
    [
      [-0.86, -0.14],
      [-0.22, -0.76],
      [0.64, -0.64],
      [0.82, 0.18],
      [0.24, 0.72],
      [-0.58, 0.56],
    ],
    [
      [-0.64, -0.58],
      [0.18, -0.82],
      [0.84, -0.18],
      [0.54, 0.68],
      [-0.28, 0.78],
      [-0.82, 0.16],
    ],
  ];

  const makeSet = (stops: readonly [string, string, string], border: string): HTMLCanvasElement[] => {
    const size = 64;
    const half = size / 2;
    const r = 24;

    return shapes.map((pts) => {
      const offscreen = document.createElement('canvas');
      offscreen.width = size;
      offscreen.height = size;
      const ctx = offscreen.getContext('2d');
      if (!ctx) return offscreen;

      ctx.save();
      ctx.translate(half, half);
      ctx.beginPath();
      pts.forEach(([px, py], idx) => {
        if (idx === 0) ctx.moveTo(px * r, py * r);
        else ctx.lineTo(px * r, py * r);
      });
      ctx.closePath();

      const grad = ctx.createLinearGradient(-r, -r, r, r);
      grad.addColorStop(0, stops[0]);
      grad.addColorStop(0.5, stops[1]);
      grad.addColorStop(1, stops[2]);
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.strokeStyle = border;
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.restore();
      return offscreen;
    });
  };

  return {
    bright: makeSet(['#FFF6CC', '#F2CD6B', '#C9952B'], 'rgba(255, 250, 224, 0.7)'),
    warm: makeSet(['#D9A73E', '#B78322', '#8F6115'], 'rgba(244, 214, 134, 0.4)'),
  };
}

function createTetParticle(
  width: number,
  height: number,
  depth: TetDepth,
  counts: { peach: number; apricot: number; gold: number },
  randomY: boolean,
): TetParticle {
  const kindRoll = Math.random();
  const kind: TetParticleKind = kindRoll < 0.4 ? 'peach' : kindRoll < 0.78 ? 'apricot' : 'gold';

  const tierRoll = Math.random();
  let tier: 0 | 1 | 2;
  if (depth === 'back') {
    tier = tierRoll < 0.5 ? 0 : 1;
  } else if (depth === 'front') {
    tier = 2;
  } else {
    tier = tierRoll < 0.4 ? 0 : tierRoll < 0.78 ? 1 : 2;
  }

  const isGold = kind === 'gold';
  const size = isGold
    ? tier === 0
      ? 7 + Math.random() * 3
      : tier === 1
        ? 9 + Math.random() * 4
        : 12 + Math.random() * 4
    : tier === 0
      ? 16 + Math.random() * 5
      : tier === 1
        ? 21 + Math.random() * 6
        : 27 + Math.random() * 7;

  const vy = isGold
    ? tier === 0
      ? 14 + Math.random() * 9
      : tier === 1
        ? 22 + Math.random() * 12
        : 30 + Math.random() * 15
    : tier === 0
      ? 18 + Math.random() * 11
      : tier === 1
        ? 28 + Math.random() * 15
        : 39 + Math.random() * 18;

  const opacity =
    tier === 0 ? 0.54 + Math.random() * 0.18 : tier === 1 ? 0.78 + Math.random() * 0.16 : 0.9 + Math.random() * 0.1;

  const spritePool = kind === 'peach' ? counts.peach : kind === 'apricot' ? counts.apricot : counts.gold;

  return {
    kind,
    x: -width * 0.12 + Math.random() * width * 1.18,
    y: randomY ? Math.random() * height : -size - Math.random() * 48,
    size,
    vy,
    vx: 7 + Math.random() * 13,
    swayAmp: tier === 0 ? 14 + Math.random() * 12 : tier === 1 ? 22 + Math.random() * 18 : 28 + Math.random() * 20,
    swayFreq: 0.55 + Math.random() * 0.45,
    swayPhase: Math.random() * Math.PI * 2,
    secondaryFreq: 1.15 + Math.random() * 0.7,
    secondaryPhase: Math.random() * Math.PI * 2,
    baseAngle: -0.5 + Math.random() * 1.0,
    rockAmp: isGold ? 0.65 + Math.random() * 0.4 : 0.4 + Math.random() * 0.28,
    flipPhase: Math.random() * Math.PI * 2,
    flipSpeed: isGold ? 1.4 + Math.random() * 1.1 : 0.65 + Math.random() * 0.55,
    bendPhase: Math.random() * Math.PI * 2,
    bendSpeed: 0.9 + Math.random() * 0.65,
    opacity,
    spriteIndex: Math.floor(Math.random() * Math.max(1, spritePool)),
  };
}

/**
 * Hiệu ứng Tết Nguyên Đán trên `<canvas>` (60fps): cánh đào thắm xen cánh mai vàng ấm
 * và mảnh vàng quỳ thủ công lấp lánh theo góc lật.
 * Tự tạm dừng khi khuất màn hình hoặc khi người dùng bật "giảm chuyển động".
 */
export function TetBlossoms({ depth = 'back', density = 1, className }: TetBlossomsProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const peachSprites = createFlowerSprites('peach');
    const apricotSprites = createFlowerSprites('apricot');
    const goldSprites = createGoldLeafSprites();
    const counts = {
      peach: peachSprites.length,
      apricot: apricotSprites.length,
      gold: goldSprites.bright.length,
    };

    let width = 0;
    let height = 0;
    let dpr = 1;
    let particles: TetParticle[] = [];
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
      const ratio = depth === 'front' ? 0.28 : depth === 'back' ? 0.72 : 1;
      const rawCount = Math.round(((width * height) / 22500) * density * ratio);
      const minCount = depth === 'front' ? (isMobile ? 4 : 8) : isMobile ? 12 : 24;
      const maxCount = depth === 'front' ? (isMobile ? 8 : 16) : isMobile ? 24 : 46;
      const targetCount = Math.max(minCount, Math.min(maxCount, rawCount));

      if (particles.length === 0) {
        particles = Array.from({ length: targetCount }, () => createTetParticle(width, height, depth, counts, true));
      } else if (particles.length < targetCount) {
        while (particles.length < targetCount) {
          particles.push(createTetParticle(width, height, depth, counts, true));
        }
      } else {
        particles.length = targetCount;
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

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        const swayWave = Math.sin(elapsed * p.swayFreq + p.swayPhase);
        const swayVel =
          Math.cos(elapsed * p.swayFreq + p.swayPhase) * p.swayAmp * 0.65 +
          Math.sin(elapsed * p.secondaryFreq + p.secondaryPhase) * p.swayAmp * 0.2;

        p.x += (p.vx + swayVel) * dt;
        p.y += Math.max(9, p.vy + swayWave * 4.5) * dt;

        if (p.y > height + p.size * 1.6 || p.x > width + p.size * 2.5) {
          particles[i] = createTetParticle(width, height, depth, counts, false);
          continue;
        }

        const fadeIn = Math.min(1, Math.max(0, (p.y + p.size) / (height * 0.08 + p.size)));
        const fadeOut = Math.min(1, Math.max(0, (height + p.size - p.y) / (height * 0.14 + p.size)));
        const alpha = p.opacity * fadeIn * fadeOut;
        if (alpha <= 0.01) continue;

        const currentAngle = p.baseAngle + swayWave * p.rockAmp;
        const flipCos = Math.cos(elapsed * p.flipSpeed + p.flipPhase);

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(currentAngle);

        if (p.kind === 'gold') {
          /* Mảnh vàng quỳ lật 3D: khi nghiêng đón sáng sẽ ánh lên sắc vàng kim sáng */
          const flipScale = 0.22 + 0.78 * Math.abs(flipCos);
          const glint = Math.pow(Math.abs(flipCos), 3);
          const sprite = glint > 0.52 ? goldSprites.bright[p.spriteIndex] : goldSprites.warm[p.spriteIndex];

          ctx.globalAlpha = Math.min(1, alpha * (0.78 + glint * 0.28));
          ctx.scale(1, flipScale);
          ctx.drawImage(sprite, -p.size / 2, -p.size / 2, p.size, p.size);
        } else {
          const bendWave = Math.sin(elapsed * p.bendSpeed + p.bendPhase);
          const skewX = bendWave * 0.16;
          const skewY = Math.cos(elapsed * p.bendSpeed + p.bendPhase) * 0.08;
          const flipY = 0.52 + 0.48 * Math.abs(flipCos);
          const sprite = p.kind === 'peach' ? peachSprites[p.spriteIndex] : apricotSprites[p.spriteIndex];

          ctx.globalAlpha = alpha;
          ctx.transform(1, skewY, skewX, flipY, 0, 0);
          ctx.drawImage(sprite, -p.size / 2, -p.size / 2, p.size, p.size);
        }

        ctx.restore();
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
    };
  }, [depth, density]);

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
