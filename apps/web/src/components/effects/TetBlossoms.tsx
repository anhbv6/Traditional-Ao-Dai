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

interface TetSparkle {
  x: number;
  y: number;
  size: number;
  vy: number;
  vx: number;
  twinkleFreq: number;
  twinklePhase: number;
  baseOpacity: number;
}

/** Quầng đèn lồng vàng-đỏ ấm ở tầng nền (tạo chiều sâu không khí lễ hội Tết, đặc biệt lung linh ở Dark Mode) */
const TET_BOKEH_SPOTS = [
  { rx: 0.14, ry: 0.18, radius: 170, driftAmpX: 18, driftAmpY: 14, driftFreqX: 0.14, driftFreqY: 0.11, phase: 0.4, pulseFreq: 0.42, pulsePhase: 0.2, baseAlpha: 0.22, tone: 'gold' as const },
  { rx: 0.44, ry: 0.15, radius: 145, driftAmpX: 16, driftAmpY: 12, driftFreqX: 0.12, driftFreqY: 0.16, phase: 2.1, pulseFreq: 0.36, pulsePhase: 1.8, baseAlpha: 0.16, tone: 'crimson' as const },
  { rx: 0.84, ry: 0.24, radius: 185, driftAmpX: 20, driftAmpY: 14, driftFreqX: 0.11, driftFreqY: 0.13, phase: 3.9, pulseFreq: 0.38, pulsePhase: 3.1, baseAlpha: 0.2, tone: 'gold' as const },
  { rx: 0.24, ry: 0.74, radius: 160, driftAmpX: 16, driftAmpY: 12, driftFreqX: 0.15, driftFreqY: 0.12, phase: 1.5, pulseFreq: 0.34, pulsePhase: 4.5, baseAlpha: 0.17, tone: 'crimson' as const },
  { rx: 0.72, ry: 0.8, radius: 175, driftAmpX: 18, driftAmpY: 12, driftFreqX: 0.13, driftFreqY: 0.15, phase: 5.0, pulseFreq: 0.4, pulsePhase: 2.4, baseAlpha: 0.19, tone: 'gold' as const },
] as const;

/** Vẽ sẵn sprite tia sao 4 cánh ánh vàng champagne dịu (tương đồng phong cách tinh tế của Giáng Sinh) */
function createTetSparkleSprite(coreColor: string, haloColor: string): HTMLCanvasElement {
  const size = 32;
  const half = size / 2;
  const offscreen = document.createElement('canvas');
  offscreen.width = size;
  offscreen.height = size;
  const ctx = offscreen.getContext('2d');
  if (!ctx) return offscreen;

  const halo = ctx.createRadialGradient(half, half, 0.5, half, half, half);
  halo.addColorStop(0, haloColor);
  halo.addColorStop(1, 'rgba(255, 240, 200, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = coreColor;
  ctx.beginPath();
  ctx.moveTo(half, 3);
  ctx.quadraticCurveTo(half + 1.1, half - 1.1, size - 3, half);
  ctx.quadraticCurveTo(half + 1.1, half + 1.1, half, size - 3);
  ctx.quadraticCurveTo(half - 1.1, half + 1.1, 3, half);
  ctx.quadraticCurveTo(half - 1.1, half - 1.1, half, 3);
  ctx.closePath();
  ctx.fill();

  return offscreen;
}

function createTetSparkle(width: number, height: number): TetSparkle {
  return {
    x: Math.random() * width,
    y: Math.random() * height,
    size: 8 + Math.random() * 8,
    vy: 5 + Math.random() * 8,
    vx: -2 + Math.random() * 5,
    twinkleFreq: 0.95 + Math.random() * 1.15,
    twinklePhase: Math.random() * Math.PI * 2,
    baseOpacity: 0.5 + Math.random() * 0.35,
  };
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
    const darkSparkle = createTetSparkleSprite('rgba(255, 240, 196, 0.92)', 'rgba(242, 198, 108, 0.42)');
    const lightSparkle = createTetSparkleSprite('rgba(218, 158, 42, 0.75)', 'rgba(232, 182, 74, 0.28)');
    const counts = {
      peach: peachSprites.length,
      apricot: apricotSprites.length,
      gold: goldSprites.bright.length,
    };

    let width = 0;
    let height = 0;
    let dpr = 1;
    let particles: TetParticle[] = [];
    let sparkles: TetSparkle[] = [];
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

      /* Tia sao vàng lấp lánh dịu ở tầng nền (không vẽ ở lớp front để tránh đè chữ) */
      const targetSparkles = depth === 'front' ? 0 : Math.max(isMobile ? 8 : 16, Math.min(isMobile ? 16 : 28, Math.round(targetCount * 0.65)));
      if (sparkles.length === 0) {
        sparkles = Array.from({ length: targetSparkles }, () => createTetSparkle(width, height));
      } else if (sparkles.length < targetSparkles) {
        while (sparkles.length < targetSparkles) {
          sparkles.push(createTetSparkle(width, height));
        }
      } else {
        sparkles.length = targetSparkles;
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

      /* 1. Quầng ánh đèn lồng vàng kim & đỏ son dịu ở tầng nền (không vẽ ở front để giữ chữ sắc nét) */
      const isDark = document.documentElement.classList.contains('dark');
      if (depth !== 'front') {
        const prevComp = ctx.globalCompositeOperation;
        if (isDark) ctx.globalCompositeOperation = 'lighter';

        const toneScale = isDark ? 1 : 0.42;
        for (const spot of TET_BOKEH_SPOTS) {
          const bx = width * spot.rx + Math.sin(elapsed * spot.driftFreqX + spot.phase) * spot.driftAmpX;
          const by = height * spot.ry + Math.cos(elapsed * spot.driftFreqY + spot.phase) * spot.driftAmpY;
          const pulse = 0.76 + 0.24 * Math.sin(elapsed * spot.pulseFreq + spot.pulsePhase);
          const alpha = spot.baseAlpha * pulse * toneScale;

          const grad = ctx.createRadialGradient(bx, by, 0, bx, by, spot.radius);
          if (spot.tone === 'gold') {
            grad.addColorStop(0, `rgba(255, 224, 148, ${alpha.toFixed(4)})`);
            grad.addColorStop(0.42, `rgba(226, 168, 72, ${(alpha * 0.45).toFixed(4)})`);
            grad.addColorStop(1, 'rgba(226, 168, 72, 0)');
          } else {
            grad.addColorStop(0, `rgba(218, 68, 78, ${alpha.toFixed(4)})`);
            grad.addColorStop(0.45, `rgba(176, 36, 48, ${(alpha * 0.42).toFixed(4)})`);
            grad.addColorStop(1, 'rgba(176, 36, 48, 0)');
          }

          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(bx, by, spot.radius, 0, Math.PI * 2);
          ctx.fill();
        }

        /* 2. Tia sao ánh vàng lấp lánh nhẹ ở tầng nền */
        const activeSparkle = isDark ? darkSparkle : lightSparkle;
        for (const sp of sparkles) {
          sp.y += sp.vy * dt;
          sp.x += sp.vx * dt;
          if (sp.y > height + sp.size) {
            sp.y = -sp.size;
            sp.x = Math.random() * width;
          }
          if (sp.x < -sp.size) sp.x = width + sp.size;
          else if (sp.x > width + sp.size) sp.x = -sp.size;

          const twinkle = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(elapsed * sp.twinkleFreq + sp.twinklePhase), 2);
          ctx.globalAlpha = sp.baseOpacity * twinkle * (isDark ? 0.92 : 0.65);
          ctx.drawImage(activeSparkle, sp.x - sp.size / 2, sp.y - sp.size / 2, sp.size, sp.size);
        }

        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = prevComp;
      }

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
