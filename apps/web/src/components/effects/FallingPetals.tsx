'use client';

import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';

type PetalDepth = 'all' | 'back' | 'front';

interface FallingPetalsProps {
  /**
   * `back` (mặc định): tầng xa + giữa, nằm SAU nội dung.
   * `front`: tầng gần (cánh lớn rõ hơn), nằm TRƯỚC nội dung — bay qua cả ảnh slider để tạo chiều sâu.
   * `all`: vẽ đủ 3 tầng trong một canvas duy nhất.
   */
  depth?: PetalDepth;
  /** Hệ số mật độ cánh hoa (1 = mặc định). */
  density?: number;
  className?: string;
}

/** Bảng màu cánh hoa đào phai Tây Bắc: gốc đậm → thân hồng phấn → mép trắng hồng trong mờ */
const PETAL_PALETTES = [
  /* Đào thắm */
  { base: '#D45279', mid: '#F09CB7', tip: '#FFEBF1', vein: 'rgba(186, 56, 96, 0.16)', edge: 'rgba(255, 240, 245, 0.65)' },
  /* Đào phai */
  { base: '#E47B9B', mid: '#F7BFD0', tip: '#FFF4F7', vein: 'rgba(198, 86, 122, 0.14)', edge: 'rgba(255, 248, 250, 0.7)' },
  /* Hồng sương mai (nhạt, mỏng manh) */
  { base: '#EC9AB3', mid: '#FBD7E3', tip: '#FFF9FB', vein: 'rgba(205, 110, 140, 0.12)', edge: 'rgba(255, 252, 253, 0.75)' },
] as const;

type PetalShapeKind = 0 | 1 | 2;

interface Petal {
  x: number;
  y: number;
  size: number;
  vy: number;
  vx: number;
  /** Đung đưa chính + phụ để quỹ đạo lượn tự nhiên, không lặp cơ học */
  swayAmp: number;
  swayFreq: number;
  swayPhase: number;
  secondaryFreq: number;
  secondaryPhase: number;
  /** Góc nghiêng gốc & biên độ chao lượn qua lại (không xoay tròn 360°) */
  baseAngle: number;
  rockAmp: number;
  /** Chuyển động lật 3D & uốn cong mềm theo sin/cos */
  flipPhase: number;
  flipSpeed: number;
  bendPhase: number;
  bendSpeed: number;
  opacity: number;
  spriteIndex: number;
}

/**
 * Vẽ đường viền cánh hoa đào mềm mại (tâm ở gốc toạ độ, hướng dọc từ cuống dưới lên đỉnh trên).
 * Đỉnh có khía nhẹ tự nhiên đặc trưng của cánh đào / anh đào.
 */
function tracePetalPath(ctx: CanvasRenderingContext2D, kind: PetalShapeKind, r: number) {
  ctx.beginPath();
  if (kind === 0) {
    /* Cánh đào tròn đầy có khía mềm ở đỉnh */
    ctx.moveTo(0, r * 0.92);
    ctx.bezierCurveTo(-r * 0.72, r * 0.56, -r * 0.88, -r * 0.34, -r * 0.3, -r * 0.86);
    ctx.bezierCurveTo(-r * 0.14, -r * 0.98, -r * 0.05, -r * 0.82, 0, -r * 0.68);
    ctx.bezierCurveTo(r * 0.05, -r * 0.82, r * 0.14, -r * 0.98, r * 0.3, -r * 0.86);
    ctx.bezierCurveTo(r * 0.88, -r * 0.34, r * 0.72, r * 0.56, 0, r * 0.92);
  } else if (kind === 1) {
    /* Cánh đào hơi thuôn, nghiêng nhẹ như đang uốn trong gió */
    ctx.moveTo(-r * 0.06, r * 0.92);
    ctx.bezierCurveTo(-r * 0.68, r * 0.48, -r * 0.72, -r * 0.38, -r * 0.18, -r * 0.9);
    ctx.bezierCurveTo(-r * 0.04, -r * 0.96, r * 0.04, -r * 0.78, r * 0.1, -r * 0.72);
    ctx.bezierCurveTo(r * 0.2, -r * 0.84, r * 0.36, -r * 0.9, r * 0.46, -r * 0.74);
    ctx.bezierCurveTo(r * 0.84, -r * 0.16, r * 0.58, r * 0.58, -r * 0.06, r * 0.92);
  } else {
    /* Cánh đào phai bầu mảnh, đầu lượn mềm */
    ctx.moveTo(0, r * 0.9);
    ctx.bezierCurveTo(-r * 0.58, r * 0.52, -r * 0.68, -r * 0.3, -r * 0.22, -r * 0.84);
    ctx.bezierCurveTo(-r * 0.08, -r * 0.94, r * 0.08, -r * 0.94, r * 0.22, -r * 0.84);
    ctx.bezierCurveTo(r * 0.68, -r * 0.3, r * 0.58, r * 0.52, 0, r * 0.9);
  }
  ctx.closePath();
}

/**
 * Vẽ sẵn bộ sprite cánh hoa đào độ phân giải cao (offscreen canvas) để mỗi frame chỉ `drawImage` —
 * giúp cánh hoa mịn, không răng cưa và chạy mượt 60fps ngay cả khi xoay/lật liên tục.
 */
function createPetalSprites(): HTMLCanvasElement[] {
  const sprites: HTMLCanvasElement[] = [];
  const canvasSize = 96;
  const half = canvasSize / 2;
  const r = 38;

  for (const palette of PETAL_PALETTES) {
    for (const kind of [0, 1, 2] as const) {
      const offscreen = document.createElement('canvas');
      offscreen.width = canvasSize;
      offscreen.height = canvasSize;
      const ctx = offscreen.getContext('2d');
      if (!ctx) continue;

      ctx.save();
      ctx.translate(half, half);

      /* 1. Thân cánh: radial gradient từ cuống đậm → thân hồng phấn → mép trắng hồng mềm */
      tracePetalPath(ctx, kind, r);
      const fillGrad = ctx.createRadialGradient(0, r * 0.72, r * 0.08, 0, 0, r * 1.65);
      fillGrad.addColorStop(0, palette.base);
      fillGrad.addColorStop(0.38, palette.mid);
      fillGrad.addColorStop(0.82, palette.tip);
      fillGrad.addColorStop(1, palette.edge);
      ctx.fillStyle = fillGrad;
      ctx.fill();

      /* 2. Clip bên trong cánh để vẽ gân mảnh và ánh cong tự nhiên */
      ctx.save();
      ctx.clip();

      /* Ánh cong mềm ở nửa trên cánh tạo độ nổi lòng mo */
      const sheen = ctx.createRadialGradient(-r * 0.18, -r * 0.15, 1, -r * 0.1, -r * 0.1, r * 0.95);
      sheen.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
      sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = sheen;
      ctx.fillRect(-half, -half, canvasSize, canvasSize);

      /* 3 đường gân hoa mảnh toả nhẹ từ cuống (cùng tông hồng dịu, không vạch trắng cứng) */
      ctx.strokeStyle = palette.vein;
      ctx.lineWidth = 1.1;
      ctx.lineCap = 'round';

      ctx.beginPath();
      ctx.moveTo(0, r * 0.85);
      ctx.quadraticCurveTo(-r * 0.04, r * 0.1, 0, -r * 0.52);
      ctx.stroke();

      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.72);
      ctx.quadraticCurveTo(-r * 0.22, r * 0.15, -r * 0.28, -r * 0.42);
      ctx.moveTo(0, r * 0.72);
      ctx.quadraticCurveTo(r * 0.22, r * 0.15, r * 0.28, -r * 0.42);
      ctx.stroke();

      ctx.restore();

      /* Viền mép cánh siêu mảnh tạo độ trong trẻo khi bay qua nền tối hoặc ảnh */
      tracePetalPath(ctx, kind, r);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = 0.9;
      ctx.stroke();

      ctx.restore();
      sprites.push(offscreen);
    }
  }

  return sprites;
}

function createPetal(
  width: number,
  height: number,
  depth: PetalDepth,
  spriteCount: number,
  randomY: boolean,
): Petal {
  const roll = Math.random();
  let tier: 0 | 1 | 2;
  if (depth === 'back') {
    tier = roll < 0.5 ? 0 : 1;
  } else if (depth === 'front') {
    tier = 2;
  } else {
    tier = roll < 0.4 ? 0 : roll < 0.78 ? 1 : 2;
  }

  const size =
    tier === 0 ? 16 + Math.random() * 5 : tier === 1 ? 21 + Math.random() * 6 : 27 + Math.random() * 8;
  const vy =
    tier === 0 ? 18 + Math.random() * 12 : tier === 1 ? 28 + Math.random() * 16 : 40 + Math.random() * 20;
  const opacity =
    tier === 0 ? 0.52 + Math.random() * 0.18 : tier === 1 ? 0.78 + Math.random() * 0.16 : 0.9 + Math.random() * 0.1;

  return {
    x: -width * 0.12 + Math.random() * width * 1.18,
    y: randomY ? Math.random() * height : -size - Math.random() * 48,
    size,
    vy,
    /* Gió thổi nhẹ từ trái sang phải */
    vx: 8 + Math.random() * 14,
    swayAmp: tier === 0 ? 14 + Math.random() * 12 : tier === 1 ? 22 + Math.random() * 18 : 30 + Math.random() * 22,
    swayFreq: 0.55 + Math.random() * 0.45,
    swayPhase: Math.random() * Math.PI * 2,
    secondaryFreq: 1.15 + Math.random() * 0.7,
    secondaryPhase: Math.random() * Math.PI * 2,
    baseAngle: -0.5 + Math.random() * 1.0,
    rockAmp: 0.4 + Math.random() * 0.28,
    flipPhase: Math.random() * Math.PI * 2,
    flipSpeed: 0.65 + Math.random() * 0.55,
    bendPhase: Math.random() * Math.PI * 2,
    bendSpeed: 0.9 + Math.random() * 0.65,
    opacity,
    spriteIndex: Math.floor(Math.random() * Math.max(1, spriteCount)),
  };
}

/**
 * Cánh hoa đào rơi theo gió trên `<canvas>` (60fps, chuyển động liên tục không giật lặp).
 * Khối cha cần `relative` (hoặc absolute/fixed) để lớp phủ `absolute inset-0` bám đúng.
 * Tự dừng khi khuất màn hình hoặc khi người dùng bật "giảm chuyển động".
 */
export function FallingPetals({ depth = 'back', density = 1, className }: FallingPetalsProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const sprites = createPetalSprites();
    if (sprites.length === 0) return;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let petals: Petal[] = [];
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
      const rawCount = Math.round(((width * height) / 24000) * density * ratio);
      const minCount = depth === 'front' ? (isMobile ? 4 : 8) : isMobile ? 12 : 24;
      const maxCount = depth === 'front' ? (isMobile ? 8 : 16) : isMobile ? 22 : 44;
      const targetCount = Math.max(minCount, Math.min(maxCount, rawCount));

      if (petals.length === 0) {
        petals = Array.from({ length: targetCount }, () => createPetal(width, height, depth, sprites.length, true));
      } else if (petals.length < targetCount) {
        while (petals.length < targetCount) {
          petals.push(createPetal(width, height, depth, sprites.length, true));
        }
      } else {
        petals.length = targetCount;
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

      for (let i = 0; i < petals.length; i++) {
        const p = petals[i];

        const swayWave = Math.sin(elapsed * p.swayFreq + p.swayPhase);
        const swayVel =
          Math.cos(elapsed * p.swayFreq + p.swayPhase) * p.swayAmp * 0.65 +
          Math.sin(elapsed * p.secondaryFreq + p.secondaryPhase) * p.swayAmp * 0.2;

        p.x += (p.vx + swayVel) * dt;
        /* Khi lượn ngang mạnh, cánh hoa hơi nâng nhẹ rồi chao xuống giống lực nâng không khí */
        p.y += Math.max(10, p.vy + swayWave * 5) * dt;

        /* Hết khung → tái sinh mượt ở đỉnh */
        if (p.y > height + p.size * 1.5 || p.x > width + p.size * 2.5) {
          petals[i] = createPetal(width, height, depth, sprites.length, false);
          continue;
        }

        /* Mờ dần ở 8% đầu và 12% cuối để cánh xuất hiện/biến mất tự nhiên */
        const fadeIn = Math.min(1, Math.max(0, (p.y + p.size) / (height * 0.08 + p.size)));
        const fadeOut = Math.min(1, Math.max(0, (height + p.size - p.y) / (height * 0.14 + p.size)));
        const alpha = p.opacity * fadeIn * fadeOut;
        if (alpha <= 0.01) continue;

        /* Chao nghiêng qua lại đồng bộ nhịp lượn (không xoay 360°) + uốn cong mềm theo gió */
        const currentAngle = p.baseAngle + swayWave * p.rockAmp;
        const bendWave = Math.sin(elapsed * p.bendSpeed + p.bendPhase);
        const skewX = bendWave * 0.16;
        const skewY = Math.cos(elapsed * p.bendSpeed + p.bendPhase) * 0.08;
        const flipY = 0.52 + 0.48 * Math.abs(Math.cos(elapsed * p.flipSpeed + p.flipPhase));

        const sprite = sprites[p.spriteIndex];
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(currentAngle);
        ctx.transform(1, skewY, skewX, flipY, 0, 0);
        ctx.drawImage(sprite, -p.size / 2, -p.size / 2, p.size, p.size);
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
