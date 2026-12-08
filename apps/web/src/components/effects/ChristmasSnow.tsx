'use client';

import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';

type ChristmasDepth = 'all' | 'back' | 'front';
type ChristmasTone = 'auto' | 'light' | 'champagne';

interface ChristmasSnowProps {
  /**
   * Giữ API tương thích với bộ hiệu ứng mùa:
   * - `back`: ánh đèn vàng champagne mờ + bông tuyết tinh thể tầng xa & giữa (nằm SAU nội dung).
   * - `front`: bông tuyết tinh thể tầng gần + tia sao nhỏ bay nhẹ phía trước nội dung.
   * - `all` (mặc định): vẽ đủ ánh đèn ấm + 3 tầng tuyết tinh thể & sao trong một canvas duy nhất.
   */
  depth?: ChristmasDepth;
  /**
   * - `auto` (mặc định): tự nhận light / dark mode.
   * - `light`: tinh thể trắng ngà + ánh đèn vàng champagne sáng ấm (cho nền tối / banner ảnh đậm).
   * - `champagne`: tinh thể ánh ngà-champagne mảnh có độ tương phản dịu (cho nền sáng kem/trắng).
   */
  tone?: ChristmasTone;
  /** Hệ số mật độ bông tuyết (1 = mặc định thưa thanh lịch). */
  density?: number;
  className?: string;
}

interface CrystalFlake {
  x: number;
  y: number;
  size: number;
  vy: number;
  vx: number;
  swayAmp: number;
  swayFreq: number;
  swayPhase: number;
  angle: number;
  rotSpeed: number;
  opacity: number;
  spriteIndex: number;
  tier: 0 | 1 | 2;
}

interface ChampagneBokeh {
  /** Toạ độ tương đối 0..1 để thích ứng mượt khi resize */
  rx: number;
  ry: number;
  radius: number;
  driftAmpX: number;
  driftAmpY: number;
  driftFreqX: number;
  driftFreqY: number;
  phase: number;
  pulseFreq: number;
  pulsePhase: number;
  baseAlpha: number;
}

interface ChampagneSparkle {
  x: number;
  y: number;
  size: number;
  vy: number;
  vx: number;
  twinkleFreq: number;
  twinklePhase: number;
  baseOpacity: number;
}

const BOKEH_SPOTS: readonly ChampagneBokeh[] = [
  { rx: 0.12, ry: 0.22, radius: 96, driftAmpX: 16, driftAmpY: 12, driftFreqX: 0.14, driftFreqY: 0.18, phase: 0.3, pulseFreq: 0.32, pulsePhase: 0.4, baseAlpha: 0.23 },
  { rx: 0.28, ry: 0.68, radius: 78, driftAmpX: 14, driftAmpY: 10, driftFreqX: 0.18, driftFreqY: 0.15, phase: 1.9, pulseFreq: 0.26, pulsePhase: 2.1, baseAlpha: 0.19 },
  { rx: 0.52, ry: 0.28, radius: 116, driftAmpX: 20, driftAmpY: 14, driftFreqX: 0.12, driftFreqY: 0.16, phase: 3.2, pulseFreq: 0.22, pulsePhase: 3.7, baseAlpha: 0.21 },
  { rx: 0.74, ry: 0.62, radius: 90, driftAmpX: 15, driftAmpY: 12, driftFreqX: 0.16, driftFreqY: 0.13, phase: 4.5, pulseFreq: 0.29, pulsePhase: 1.2, baseAlpha: 0.2 },
  { rx: 0.88, ry: 0.2, radius: 72, driftAmpX: 12, driftAmpY: 10, driftFreqX: 0.2, driftFreqY: 0.17, phase: 5.4, pulseFreq: 0.34, pulsePhase: 4.9, baseAlpha: 0.22 },
];

function resolveDark(tone: ChristmasTone): boolean {
  if (tone === 'light') return true;
  if (tone === 'champagne') return false;
  return typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
}

/**
 * Vẽ sẵn 3 mẫu bông tuyết tinh thể 6 cánh nét siêu mảnh như mũi ren thêu tay (offscreen canvas 88×88).
 */
function createCrystalSprites(strokeColor: string, glowColor: string, accentColor: string): HTMLCanvasElement[] {
  const sprites: HTMLCanvasElement[] = [];
  const size = 88;
  const half = size / 2;
  const r = 32;

  for (const variant of [0, 1, 2] as const) {
    const offscreen = document.createElement('canvas');
    offscreen.width = size;
    offscreen.height = size;
    const ctx = offscreen.getContext('2d');
    if (!ctx) continue;

    ctx.save();
    ctx.translate(half, half);

    /* Quầng sáng siêu mờ ở tâm tinh thể để nổi thanh thoát khi bay qua nền ảnh */
    const coreGlow = ctx.createRadialGradient(0, 0, 1, 0, 0, r * 0.95);
    coreGlow.addColorStop(0, glowColor);
    coreGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = coreGlow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.95, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = strokeColor;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    /* 6 trục đối xứng mảnh */
    for (let arm = 0; arm < 6; arm++) {
      ctx.save();
      ctx.rotate((arm * Math.PI) / 3);

      /* Trục chính */
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -r);
      ctx.stroke();

      if (variant === 0) {
        /* Mẫu 0: tinh thể cổ điển 2 cặp nhánh chữ V + chấm mảnh đầu cánh */
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.42);
        ctx.lineTo(-r * 0.24, -r * 0.62);
        ctx.moveTo(0, -r * 0.42);
        ctx.lineTo(r * 0.24, -r * 0.62);

        ctx.moveTo(0, -r * 0.72);
        ctx.lineTo(-r * 0.16, -r * 0.86);
        ctx.moveTo(0, -r * 0.72);
        ctx.lineTo(r * 0.16, -r * 0.86);
        ctx.stroke();
      } else if (variant === 1) {
        /* Mẫu 1: kiểu ren thêu hình thoi nhỏ ở giữa nhánh */
        ctx.lineWidth = 0.95;
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.34);
        ctx.lineTo(-r * 0.14, -r * 0.5);
        ctx.lineTo(0, -r * 0.66);
        ctx.lineTo(r * 0.14, -r * 0.5);
        ctx.closePath();
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(0, -r * 0.78);
        ctx.lineTo(-r * 0.14, -r * 0.92);
        ctx.moveTo(0, -r * 0.78);
        ctx.lineTo(r * 0.14, -r * 0.92);
        ctx.stroke();
      } else {
        /* Mẫu 2: tinh thể thanh mảnh 3 nhánh ngắn đều như cành thông nhỏ */
        ctx.lineWidth = 0.95;
        const nodes: ReadonlyArray<readonly [number, number]> = [
          [0.34, 0.22],
          [0.58, 0.18],
          [0.78, 0.12],
        ];
        ctx.beginPath();
        for (const [pos, spread] of nodes) {
          ctx.moveTo(0, -r * pos);
          ctx.lineTo(-r * spread, -r * (pos + spread * 0.78));
          ctx.moveTo(0, -r * pos);
          ctx.lineTo(r * spread, -r * (pos + spread * 0.78));
        }
        ctx.stroke();
      }

      /* Điểm nhấn nhỏ ở đầu nhánh */
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.arc(0, -r, 1.35, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    /* Vòng lục giác mảnh ở tâm tạo cảm giác mũi thêu */
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    const hexR = r * 0.22;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - Math.PI / 6;
      const hx = Math.cos(a) * hexR;
      const hy = Math.sin(a) * hexR;
      if (i === 0) ctx.moveTo(hx, hy);
      else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
    ctx.stroke();

    ctx.restore();
    sprites.push(offscreen);
  }

  return sprites;
}

/** Vẽ sprite ánh đèn bokeh vàng kim ấm (128×128). */
function createBokehSprite(): HTMLCanvasElement {
  const size = 128;
  const half = size / 2;
  const offscreen = document.createElement('canvas');
  offscreen.width = size;
  offscreen.height = size;
  const ctx = offscreen.getContext('2d');
  if (!ctx) return offscreen;

  const grad = ctx.createRadialGradient(half, half, 4, half, half, half);
  grad.addColorStop(0, 'rgba(255, 236, 168, 0.96)');
  grad.addColorStop(0.36, 'rgba(244, 196, 86, 0.52)');
  grad.addColorStop(0.72, 'rgba(222, 162, 46, 0.18)');
  grad.addColorStop(1, 'rgba(222, 162, 46, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return offscreen;
}

/** Vẽ sprite sao 4 cánh mảnh tông vàng champagne (40×40). */
function createSparkleSprite(core: string, ray: string): HTMLCanvasElement {
  const size = 40;
  const half = size / 2;
  const offscreen = document.createElement('canvas');
  offscreen.width = size;
  offscreen.height = size;
  const ctx = offscreen.getContext('2d');
  if (!ctx) return offscreen;

  const glow = ctx.createRadialGradient(half, half, 0.5, half, half, half * 0.72);
  glow.addColorStop(0, core);
  glow.addColorStop(0.35, ray);
  glow.addColorStop(1, 'rgba(255, 240, 196, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  /* 4 tia mảnh chữ thập */
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.moveTo(half, 3);
  ctx.quadraticCurveTo(half + 1.2, half - 1.2, size - 3, half);
  ctx.quadraticCurveTo(half + 1.2, half + 1.2, half, size - 3);
  ctx.quadraticCurveTo(half - 1.2, half + 1.2, 3, half);
  ctx.quadraticCurveTo(half - 1.2, half - 1.2, half, 3);
  ctx.closePath();
  ctx.fill();

  return offscreen;
}

function createCrystalFlake(
  width: number,
  height: number,
  depth: ChristmasDepth,
  spriteCount: number,
  randomY: boolean,
): CrystalFlake {
  const roll = Math.random();
  let tier: 0 | 1 | 2;
  if (depth === 'back') {
    tier = roll < 0.54 ? 0 : 1;
  } else if (depth === 'front') {
    tier = 2;
  } else {
    tier = roll < 0.45 ? 0 : roll < 0.82 ? 1 : 2;
  }

  const size =
    tier === 0 ? 14 + Math.random() * 5 : tier === 1 ? 20 + Math.random() * 6 : 26 + Math.random() * 8;
  const vy =
    tier === 0 ? 14 + Math.random() * 9 : tier === 1 ? 22 + Math.random() * 12 : 31 + Math.random() * 14;
  const opacity =
    tier === 0 ? 0.44 + Math.random() * 0.2 : tier === 1 ? 0.68 + Math.random() * 0.2 : 0.84 + Math.random() * 0.14;

  return {
    x: Math.random() * width,
    y: randomY ? Math.random() * height : -size - Math.random() * 36,
    size,
    vy,
    vx: -3 + Math.random() * 8,
    swayAmp: tier === 0 ? 8 + Math.random() * 8 : tier === 1 ? 14 + Math.random() * 12 : 18 + Math.random() * 14,
    swayFreq: 0.42 + Math.random() * 0.42,
    swayPhase: Math.random() * Math.PI * 2,
    angle: Math.random() * Math.PI * 2,
    /* Xoay cực chậm để tinh thể lấp lánh mà không bị chóng mặt */
    rotSpeed: (Math.random() < 0.5 ? -1 : 1) * (0.14 + Math.random() * 0.26),
    opacity,
    spriteIndex: Math.floor(Math.random() * Math.max(1, spriteCount)),
    tier,
  };
}

function createSparkle(width: number, height: number): ChampagneSparkle {
  return {
    x: Math.random() * width,
    y: Math.random() * height,
    size: 9 + Math.random() * 8,
    vy: 6 + Math.random() * 10,
    vx: -2 + Math.random() * 5,
    twinkleFreq: 1.05 + Math.random() * 1.25,
    twinklePhase: Math.random() * Math.PI * 2,
    baseOpacity: 0.62 + Math.random() * 0.36,
  };
}

/**
 * Hiệu ứng Giáng Sinh ấm áp trên `<canvas>` (60fps):
 * bông tuyết tinh thể 6 cánh vẽ nét siêu mảnh như ren thêu rơi chậm,
 * kết hợp ánh đèn bokeh và tia sao vàng champagne dịu.
 * Tự thích ứng light / dark mode (`tone="auto"`), tự dừng khi khuất màn hình hoặc bật "giảm chuyển động".
 */
export function ChristmasSnow({
  depth = 'all',
  tone = 'auto',
  density = 1,
  className,
}: ChristmasSnowProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const lightCrystals = createCrystalSprites(
      'rgba(255, 248, 224, 0.9)',
      'rgba(255, 232, 152, 0.26)',
      'rgba(255, 226, 126, 0.96)',
    );
    const champagneCrystals = createCrystalSprites(
      'rgba(166, 134, 78, 0.66)',
      'rgba(255, 240, 186, 0.52)',
      'rgba(218, 162, 46, 0.92)',
    );
    const bokehSprite = createBokehSprite();
    const lightSparkle = createSparkleSprite('rgba(255, 244, 184, 1)', 'rgba(248, 204, 88, 0.62)');
    const champagneSparkle = createSparkleSprite('rgba(220, 162, 32, 0.96)', 'rgba(242, 192, 68, 0.48)');

    let width = 0;
    let height = 0;
    let dpr = 1;
    let flakes: CrystalFlake[] = [];
    let sparkles: ChampagneSparkle[] = [];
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
      const rawFlakes = Math.round(((width * height) / 28000) * density * ratio);
      const minFlakes = depth === 'front' ? (isMobile ? 4 : 7) : isMobile ? 10 : 20;
      const maxFlakes = depth === 'front' ? (isMobile ? 7 : 14) : isMobile ? 20 : 38;
      const targetFlakes = Math.max(minFlakes, Math.min(maxFlakes, rawFlakes));

      if (flakes.length === 0) {
        flakes = Array.from({ length: targetFlakes }, () =>
          createCrystalFlake(width, height, depth, lightCrystals.length, true),
        );
      } else if (flakes.length < targetFlakes) {
        while (flakes.length < targetFlakes) {
          flakes.push(createCrystalFlake(width, height, depth, lightCrystals.length, true));
        }
      } else {
        flakes.length = targetFlakes;
      }

      const targetSparkles = Math.max(isMobile ? 7 : 14, Math.min(isMobile ? 14 : 28, Math.round(targetFlakes * 0.72)));
      if (sparkles.length === 0) {
        sparkles = Array.from({ length: targetSparkles }, () => createSparkle(width, height));
      } else if (sparkles.length < targetSparkles) {
        while (sparkles.length < targetSparkles) {
          sparkles.push(createSparkle(width, height));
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

      const isDark = resolveDark(tone);
      const activeCrystals = isDark ? lightCrystals : champagneCrystals;
      const activeSparkle = isDark ? lightSparkle : champagneSparkle;

      ctx.clearRect(0, 0, width, height);

      /* 1. Ánh đèn vàng champagne mờ ở tầng nền (không vẽ ở lớp front để giữ chữ sắc nét) */
      if (depth !== 'front') {
        const prevComp = ctx.globalCompositeOperation;
        if (isDark) ctx.globalCompositeOperation = 'lighter';

        const toneScale = isDark ? 1 : 0.9;
        for (const spot of BOKEH_SPOTS) {
          const bx = width * spot.rx + Math.sin(elapsed * spot.driftFreqX + spot.phase) * spot.driftAmpX;
          const by = height * spot.ry + Math.cos(elapsed * spot.driftFreqY + spot.phase) * spot.driftAmpY;
          const pulse = 0.72 + 0.28 * Math.sin(elapsed * spot.pulseFreq + spot.pulsePhase);
          const drawR = spot.radius * (width < 640 ? 0.65 : 1);

          ctx.globalAlpha = spot.baseAlpha * pulse * toneScale;
          ctx.drawImage(bokehSprite, bx - drawR, by - drawR, drawR * 2, drawR * 2);
        }

        ctx.globalCompositeOperation = prevComp;
      }

      /* 2. Bông tuyết tinh thể 6 cánh mảnh */
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.y += f.vy * dt;
        f.x += (f.vx + Math.sin(elapsed * f.swayFreq + f.swayPhase) * f.swayAmp) * dt;
        f.angle += f.rotSpeed * dt;

        if (f.x < -f.size) f.x = width + f.size;
        else if (f.x > width + f.size) f.x = -f.size;

        if (f.y > height + f.size * 1.4) {
          flakes[i] = createCrystalFlake(width, height, depth, activeCrystals.length, false);
          continue;
        }

        const fadeIn = Math.min(1, Math.max(0, (f.y + f.size) / (height * 0.08 + f.size)));
        const fadeOut = Math.min(1, Math.max(0, (height + f.size - f.y) / (height * 0.14 + f.size)));
        const alpha = f.opacity * fadeIn * fadeOut;
        if (alpha <= 0.015) continue;

        const sprite = activeCrystals[f.spriteIndex];
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(f.x, f.y);
        ctx.rotate(f.angle);
        ctx.drawImage(sprite, -f.size / 2, -f.size / 2, f.size, f.size);
        ctx.restore();
      }

      /* 3. Tia sao 4 cánh vàng champagne nhỏ lấp lánh dịu */
      const prevComp = ctx.globalCompositeOperation;
      if (isDark) ctx.globalCompositeOperation = 'lighter';

      for (let i = 0; i < sparkles.length; i++) {
        const s = sparkles[i];
        s.y += s.vy * dt;
        s.x += s.vx * dt;

        if (s.y > height + s.size) {
          s.y = -s.size;
          s.x = Math.random() * width;
        }
        if (s.x < -s.size) s.x = width + s.size;
        else if (s.x > width + s.size) s.x = -s.size;

        const wave = Math.sin(elapsed * s.twinkleFreq + s.twinklePhase);
        const twinkle = wave > 0 ? Math.pow(wave, 1.8) : 0.1;
        const alpha = s.baseOpacity * twinkle;
        if (alpha <= 0.02) continue;

        const drawSize = s.size * (0.82 + twinkle * 0.52);
        ctx.globalAlpha = alpha;
        ctx.drawImage(activeSparkle, s.x - drawSize / 2, s.y - drawSize / 2, drawSize, drawSize);
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = prevComp;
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
