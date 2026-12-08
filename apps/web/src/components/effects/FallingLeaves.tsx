'use client';

import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';

type LeafDepth = 'all' | 'back' | 'front';

interface FallingLeavesProps {
  /**
   * Giữ API tương thích với `FallingPetals` và `FallingSnow`:
   * - `back` (mặc định): tầng xa + giữa, nằm SAU nội dung.
   * - `front`: tầng gần (lá lớn, rõ gân hơn), nằm TRƯỚC nội dung để tạo chiều sâu.
   * - `all`: vẽ đủ 3 tầng trong một canvas duy nhất.
   */
  depth?: LeafDepth;
  /** Hệ số mật độ lá (1 = mặc định thưa vừa mắt, không rối mắt). */
  density?: number;
  className?: string;
}

/**
 * Bảng màu lá thu vùng cao trầm ấm (tránh cam/vàng neon gắt):
 * gồm lá vàng mật, cam đất, đỏ rượu cuối thu (ăn tông với màu chủ đạo Thiên Canh) và lá vàng rêu đang chuyển mùa.
 */
const LEAF_PALETTES = [
  /* Vàng mật nắng thu */
  {
    base: '#9E6424',
    mid: '#CFA049',
    tip: '#E8CC82',
    mottle: 'rgba(146, 84, 24, 0.2)',
    vein: 'rgba(104, 58, 16, 0.34)',
    stem: '#7B4E21',
    edge: 'rgba(248, 232, 186, 0.35)',
  },
  /* Cam đất trầm */
  {
    base: '#853C22',
    mid: '#BC6739',
    tip: '#DF9F69',
    mottle: 'rgba(116, 46, 20, 0.22)',
    vein: 'rgba(92, 38, 18, 0.34)',
    stem: '#6D341E',
    edge: 'rgba(240, 198, 158, 0.3)',
  },
  /* Đỏ gạch / lá sau sau cuối thu */
  {
    base: '#6E2424',
    mid: '#A34338',
    tip: '#CC7D64',
    mottle: 'rgba(92, 26, 26, 0.22)',
    vein: 'rgba(78, 22, 22, 0.36)',
    stem: '#5E2420',
    edge: 'rgba(228, 164, 146, 0.28)',
  },
  /* Vàng ô-liu chuyển mùa (tạo cảm giác tự nhiên, không đồng màu nhân tạo) */
  {
    base: '#7A7534',
    mid: '#AEA350',
    tip: '#D6CA80',
    mottle: 'rgba(112, 92, 36, 0.2)',
    vein: 'rgba(84, 78, 30, 0.32)',
    stem: '#645E2B',
    edge: 'rgba(236, 228, 178, 0.3)',
  },
] as const;

/**
 * 3 dáng lá thu tự nhiên, hơi bất đối xứng để không bị cứng kiểu vector đối xứng:
 * - 0: Lá bầu thuôn nhọn (dáng lá thu truyền thống)
 * - 1: Lá sau sau 3 thùy mềm (phong hương vùng cao Tây Bắc)
 * - 2: Lá thon dài hơi cong theo gió
 */
type LeafShapeKind = 0 | 1 | 2;

interface Leaf {
  x: number;
  y: number;
  size: number;
  vy: number;
  vx: number;
  /** Nhịp chao lượn quả lắc đặc trưng của lá khô rơi trong không khí */
  swayAmp: number;
  swayFreq: number;
  swayPhase: number;
  secondaryFreq: number;
  secondaryPhase: number;
  /** Góc nghiêng nền & biên độ lắc khi trượt ngang */
  baseAngle: number;
  rockAmp: number;
  /** Lật mặt lá 3D chậm rãi và độ uốn cong mép */
  flipPhase: number;
  flipSpeed: number;
  bendPhase: number;
  bendSpeed: number;
  opacity: number;
  spriteIndex: number;
  /** Hướng cong gương trái/phải để các lá không bị lặp dáng giống hệt nhau */
  mirror: 1 | -1;
}

/** Vẽ đường bao từng dáng lá quanh tâm (0, 0), cuống ở phía dưới (+y), mũi lá hướng lên (-y). */
function traceLeafPath(ctx: CanvasRenderingContext2D, kind: LeafShapeKind, r: number) {
  ctx.beginPath();
  if (kind === 0) {
    /* Lá bầu thuôn nhọn, hơi lệch tự nhiên */
    ctx.moveTo(0, r * 0.78);
    ctx.bezierCurveTo(-r * 0.62, r * 0.56, -r * 0.72, -r * 0.16, -r * 0.22, -r * 0.72);
    ctx.quadraticCurveTo(-r * 0.06, -r * 0.9, 0.04 * r, -r * 1.0);
    ctx.quadraticCurveTo(r * 0.16, -r * 0.84, r * 0.3, -r * 0.64);
    ctx.bezierCurveTo(r * 0.74, -r * 0.08, r * 0.56, r * 0.56, 0, r * 0.78);
  } else if (kind === 1) {
    /* Lá sau sau (phong hương) 3 thùy mềm, không sắc nhọn kiểu lá phong công nghiệp */
    ctx.moveTo(0, r * 0.74);
    /* Thùy trái */
    ctx.bezierCurveTo(-r * 0.36, r * 0.68, -r * 0.72, r * 0.42, -r * 0.88, r * 0.04);
    ctx.bezierCurveTo(-r * 0.66, -r * 0.04, -r * 0.48, -r * 0.02, -r * 0.38, -r * 0.16);
    /* Thùy giữa */
    ctx.bezierCurveTo(-r * 0.44, -r * 0.46, -r * 0.24, -r * 0.78, 0, -r * 1.02);
    ctx.bezierCurveTo(r * 0.24, -r * 0.76, r * 0.42, -r * 0.44, r * 0.36, -r * 0.16);
    /* Thùy phải */
    ctx.bezierCurveTo(r * 0.5, -r * 0.02, r * 0.7, -r * 0.08, r * 0.9, r * 0.08);
    ctx.bezierCurveTo(r * 0.7, r * 0.44, r * 0.34, r * 0.68, 0, r * 0.74);
  } else {
    /* Lá thon dài uốn cong nhẹ */
    ctx.moveTo(-r * 0.08, r * 0.82);
    ctx.bezierCurveTo(-r * 0.46, r * 0.44, -r * 0.44, -r * 0.28, -r * 0.06, -r * 0.84);
    ctx.quadraticCurveTo(r * 0.04, -r * 0.96, r * 0.14, -r * 1.02);
    ctx.bezierCurveTo(r * 0.44, -r * 0.42, r * 0.46, r * 0.34, -r * 0.08, r * 0.82);
  }
  ctx.closePath();
}

/** Vẽ cuống lá mảnh và hệ gân phù hợp từng dáng lá để khi rơi gần vẫn sắc nét, tự nhiên. */
function drawLeafVeins(ctx: CanvasRenderingContext2D, kind: LeafShapeKind, r: number, color: string) {
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';

  /* Gân chính */
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(0, r * 0.76);
  if (kind === 2) {
    ctx.quadraticCurveTo(r * 0.06, -r * 0.08, r * 0.1, -r * 0.82);
  } else {
    ctx.quadraticCurveTo(-r * 0.03, -r * 0.06, 0.02 * r, -r * 0.84);
  }
  ctx.stroke();

  /* Gân phụ */
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  if (kind === 1) {
    /* 2 gân phụ dẫn ra 2 thùy bên của lá sau sau */
    ctx.moveTo(0, r * 0.48);
    ctx.quadraticCurveTo(-r * 0.34, r * 0.34, -r * 0.7, r * 0.08);
    ctx.moveTo(0, r * 0.48);
    ctx.quadraticCurveTo(r * 0.34, r * 0.34, r * 0.72, r * 0.1);
    /* Cặp gân nhỏ ở thùy giữa */
    ctx.moveTo(0, -r * 0.06);
    ctx.quadraticCurveTo(-r * 0.14, -r * 0.26, -r * 0.22, -r * 0.5);
    ctx.moveTo(0, -r * 0.06);
    ctx.quadraticCurveTo(r * 0.14, -r * 0.26, r * 0.22, -r * 0.48);
  } else if (kind === 0) {
    const pairs: ReadonlyArray<readonly [number, number, number]> = [
      [0.44, 0.38, 0.1],
      [0.14, 0.42, -0.2],
      [-0.18, 0.3, -0.52],
    ];
    for (const [startY, spreadX, endY] of pairs) {
      ctx.moveTo(0, r * startY);
      ctx.quadraticCurveTo(-r * spreadX * 0.55, r * (startY - 0.14), -r * spreadX, r * endY);
      ctx.moveTo(0, r * startY);
      ctx.quadraticCurveTo(r * spreadX * 0.55, r * (startY - 0.12), r * spreadX * 0.94, r * (endY + 0.04));
    }
  } else {
    const pairs: ReadonlyArray<readonly [number, number, number]> = [
      [0.42, 0.24, 0.08],
      [0.08, 0.24, -0.28],
      [-0.26, 0.18, -0.58],
    ];
    for (const [startY, spreadX, endY] of pairs) {
      ctx.moveTo(r * 0.02, r * startY);
      ctx.quadraticCurveTo(-r * spreadX * 0.5, r * (startY - 0.14), -r * spreadX, r * endY);
      ctx.moveTo(r * 0.02, r * startY);
      ctx.quadraticCurveTo(r * spreadX * 0.65, r * (startY - 0.14), r * spreadX * 1.05, r * endY);
    }
  }
  ctx.stroke();
}

/**
 * Vẽ sẵn bộ sprite lá thu độ phân giải cao (offscreen canvas) để vòng lặp 60fps chỉ gọi `drawImage`.
 */
function createLeafSprites(): HTMLCanvasElement[] {
  const sprites: HTMLCanvasElement[] = [];
  const canvasSize = 112;
  const half = canvasSize / 2;
  const r = 38;

  for (const palette of LEAF_PALETTES) {
    for (const kind of [0, 1, 2] as const) {
      const offscreen = document.createElement('canvas');
      offscreen.width = canvasSize;
      offscreen.height = canvasSize;
      const ctx = offscreen.getContext('2d');
      if (!ctx) continue;

      ctx.save();
      ctx.translate(half, half - 4);

      /* 1. Cuống lá mảnh hơi cong ở đáy */
      ctx.strokeStyle = palette.stem;
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, r * 0.72);
      ctx.quadraticCurveTo(-r * 0.06, r * 0.96, r * 0.06, r * 1.16);
      ctx.stroke();

      /* 2. Thân lá: chuyển sắc tự nhiên từ gốc sẫm → thân ấm → mép sáng nhẹ */
      traceLeafPath(ctx, kind, r);
      const fillGrad = ctx.createLinearGradient(-r * 0.25, r * 0.85, r * 0.35, -r * 0.95);
      fillGrad.addColorStop(0, palette.base);
      fillGrad.addColorStop(0.52, palette.mid);
      fillGrad.addColorStop(1, palette.tip);
      ctx.fillStyle = fillGrad;
      ctx.fill();

      /* 3. Clip trong phiến lá để vẽ đốm chuyển màu tự nhiên, ánh sáng nhẹ và hệ gân */
      ctx.save();
      ctx.clip();

      /* Vệt chuyển màu lệch tâm giúp mặt lá có sắc thái hữu cơ, không phẳng lì */
      const mottle = ctx.createRadialGradient(r * 0.24, r * 0.12, 2, r * 0.24, r * 0.12, r * 0.78);
      mottle.addColorStop(0, palette.mottle);
      mottle.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = mottle;
      ctx.fillRect(-half, -half, canvasSize, canvasSize);

      /* Ánh sáng nhẹ dọc một bên phiến lá tạo cảm giác uốn cong */
      const sheen = ctx.createLinearGradient(-r * 0.7, -r * 0.4, r * 0.4, r * 0.2);
      sheen.addColorStop(0, 'rgba(255, 248, 224, 0.2)');
      sheen.addColorStop(0.5, 'rgba(255, 248, 224, 0)');
      ctx.fillStyle = sheen;
      ctx.fillRect(-half, -half, canvasSize, canvasSize);

      drawLeafVeins(ctx, kind, r, palette.vein);
      ctx.restore();

      /* 4. Viền mép siêu mảnh để lá không chìm khi bay qua nền tối hoặc ảnh */
      traceLeafPath(ctx, kind, r);
      ctx.strokeStyle = palette.edge;
      ctx.lineWidth = 0.8;
      ctx.stroke();

      ctx.restore();
      sprites.push(offscreen);
    }
  }

  return sprites;
}

function createLeaf(
  width: number,
  height: number,
  depth: LeafDepth,
  spriteCount: number,
  randomY: boolean,
): Leaf {
  const roll = Math.random();
  let tier: 0 | 1 | 2;
  if (depth === 'back') {
    tier = roll < 0.52 ? 0 : 1;
  } else if (depth === 'front') {
    tier = 2;
  } else {
    tier = roll < 0.42 ? 0 : roll < 0.8 ? 1 : 2;
  }

  const size =
    tier === 0 ? 18 + Math.random() * 6 : tier === 1 ? 25 + Math.random() * 7 : 32 + Math.random() * 9;
  const vy =
    tier === 0 ? 15 + Math.random() * 10 : tier === 1 ? 23 + Math.random() * 13 : 33 + Math.random() * 16;
  const opacity =
    tier === 0 ? 0.5 + Math.random() * 0.18 : tier === 1 ? 0.76 + Math.random() * 0.16 : 0.88 + Math.random() * 0.12;

  return {
    x: -width * 0.14 + Math.random() * width * 1.2,
    y: randomY ? Math.random() * height : -size - Math.random() * 56,
    size,
    vy,
    /* Gió thu thổi nhẹ từ trái sang phải */
    vx: 6 + Math.random() * 12,
    swayAmp: tier === 0 ? 18 + Math.random() * 14 : tier === 1 ? 28 + Math.random() * 20 : 38 + Math.random() * 26,
    swayFreq: 0.48 + Math.random() * 0.38,
    swayPhase: Math.random() * Math.PI * 2,
    secondaryFreq: 1.05 + Math.random() * 0.55,
    secondaryPhase: Math.random() * Math.PI * 2,
    baseAngle: -0.45 + Math.random() * 0.9,
    rockAmp: 0.52 + Math.random() * 0.34,
    flipPhase: Math.random() * Math.PI * 2,
    flipSpeed: 0.45 + Math.random() * 0.48,
    bendPhase: Math.random() * Math.PI * 2,
    bendSpeed: 0.7 + Math.random() * 0.55,
    opacity,
    spriteIndex: Math.floor(Math.random() * Math.max(1, spriteCount)),
    mirror: Math.random() < 0.5 ? 1 : -1,
  };
}

/**
 * Hiệu ứng lá thu rơi chao lượn trên `<canvas>` (60fps, bảng màu trầm ấm theo tinh thần Thiên Canh).
 * Khối cha cần đặt `relative` (hoặc `absolute`/`fixed`) để lớp phủ `absolute inset-0` bám đúng.
 * Tự tạm dừng khi khuất màn hình hoặc khi người dùng bật "giảm chuyển động".
 */
export function FallingLeaves({ depth = 'back', density = 1, className }: FallingLeavesProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const sprites = createLeafSprites();
    if (sprites.length === 0) return;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let leaves: Leaf[] = [];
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

      /* Mật độ thưa hơn cánh hoa một chút vì phiến lá lớn hơn */
      const isMobile = width < 640;
      const ratio = depth === 'front' ? 0.28 : depth === 'back' ? 0.72 : 1;
      const rawCount = Math.round(((width * height) / 30000) * density * ratio);
      const minCount = depth === 'front' ? (isMobile ? 3 : 6) : isMobile ? 9 : 18;
      const maxCount = depth === 'front' ? (isMobile ? 6 : 13) : isMobile ? 16 : 34;
      const targetCount = Math.max(minCount, Math.min(maxCount, rawCount));

      if (leaves.length === 0) {
        leaves = Array.from({ length: targetCount }, () => createLeaf(width, height, depth, sprites.length, true));
      } else if (leaves.length < targetCount) {
        while (leaves.length < targetCount) {
          leaves.push(createLeaf(width, height, depth, sprites.length, true));
        }
      } else {
        leaves.length = targetCount;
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

      /* Làn gió thu thoảng qua đồng bộ nhẹ giữa các lá, tạo nhịp tự nhiên */
      const breeze = (Math.sin(elapsed * 0.32) * 0.65 + Math.sin(elapsed * 0.77) * 0.35) * 10;

      for (let i = 0; i < leaves.length; i++) {
        const leaf = leaves[i];

        const swayAngle = elapsed * leaf.swayFreq + leaf.swayPhase;
        const swayWave = Math.sin(swayAngle);
        const swaySlope = Math.cos(swayAngle);

        const swayVel =
          swaySlope * leaf.swayAmp * 0.75 +
          Math.sin(elapsed * leaf.secondaryFreq + leaf.secondaryPhase) * leaf.swayAmp * 0.18;

        leaf.x += (leaf.vx + breeze + swayVel) * dt;
        /* Quỹ đạo quả lắc: ở hai đỉnh biên chao (|swaySlope| nhỏ) lá chững lại nhẹ rồi trượt xuống */
        const glideBoost = Math.abs(swaySlope) * 10 - 3;
        leaf.y += Math.max(8, leaf.vy + glideBoost) * dt;

        /* Hết khung → tái sinh mượt phía trên */
        if (leaf.y > height + leaf.size * 1.5 || leaf.x > width + leaf.size * 2.5 || leaf.x < -leaf.size * 3) {
          leaves[i] = createLeaf(width, height, depth, sprites.length, false);
          continue;
        }

        /* Mờ dần ở mép trên và mép dưới để xuất hiện/biến mất tự nhiên */
        const fadeIn = Math.min(1, Math.max(0, (leaf.y + leaf.size) / (height * 0.08 + leaf.size)));
        const fadeOut = Math.min(1, Math.max(0, (height + leaf.size - leaf.y) / (height * 0.14 + leaf.size)));
        const alpha = leaf.opacity * fadeIn * fadeOut;
        if (alpha <= 0.01) continue;

        /* Nghiêng theo chiều trượt ngang (tạo cảm giác lá lướt trên không khí) + lật 3D nhẹ */
        const currentAngle = leaf.baseAngle - swayWave * leaf.rockAmp;
        const bendWave = Math.sin(elapsed * leaf.bendSpeed + leaf.bendPhase);
        const skewX = bendWave * 0.14;
        const skewY = Math.cos(elapsed * leaf.bendSpeed + leaf.bendPhase) * 0.06;
        const flipY = 0.42 + 0.58 * Math.abs(Math.cos(elapsed * leaf.flipSpeed + leaf.flipPhase));

        const sprite = sprites[leaf.spriteIndex];
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(leaf.x, leaf.y);
        ctx.rotate(currentAngle);
        ctx.transform(leaf.mirror, skewY, skewX, flipY, 0, 0);
        ctx.drawImage(sprite, -leaf.size / 2, -leaf.size / 2, leaf.size, leaf.size);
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
