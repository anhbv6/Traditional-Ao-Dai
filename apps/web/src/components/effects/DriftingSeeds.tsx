'use client';

import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';

type SeedDepth = 'all' | 'back' | 'front';
type SeedTone = 'auto' | 'light' | 'warm';

interface DriftingSeedsProps {
  /**
   * Giữ API tương thích với `FallingPetals`, `FallingLeaves`, `FallingSnow`, `SummerSunlight`:
   * - `back`: tầng xa + giữa, nằm SAU nội dung.
   * - `front`: tầng gần (bông lớn, rõ sợi tơ hơn), nằm TRƯỚC nội dung.
   * - `all` (mặc định): vẽ đủ 3 tầng trong một canvas duy nhất.
   */
  depth?: SeedDepth;
  /**
   * - `auto` (mặc định): tự nhận light / dark mode.
   * - `light`: sợi tơ trắng ngà (cho nền tối / ảnh banner đậm).
   * - `warm`: sợi tơ ánh rơm/ngà dịu có độ tương phản nhẹ (cho nền sáng kem/trắng).
   */
  tone?: SeedTone;
  /** Hệ số mật độ bông (1 = mặc định thưa thoáng). */
  density?: number;
  className?: string;
}

interface SeedPalette {
  filament: string;
  filamentTip: string;
  halo: string;
  stem: string;
  seedBody: string;
}

const SEED_PALETTES: Record<'light' | 'warm', SeedPalette> = {
  /* Cho nền tối / dark mode / banner ảnh đậm */
  light: {
    filament: 'rgba(255, 252, 244, 0.78)',
    filamentTip: 'rgba(255, 255, 250, 0.92)',
    halo: 'rgba(255, 250, 238, 0.16)',
    stem: 'rgba(242, 232, 210, 0.72)',
    seedBody: '#DFC99B',
  },
  /* Cho nền sáng kem giấy dó của storefront — đủ rõ nét mà vẫn mộc mạc, thanh thoát */
  warm: {
    filament: 'rgba(154, 134, 108, 0.52)',
    filamentTip: 'rgba(255, 252, 245, 0.92)',
    halo: 'rgba(255, 250, 240, 0.45)',
    stem: 'rgba(138, 114, 86, 0.65)',
    seedBody: '#9A7B56',
  },
};

interface Seed {
  x: number;
  y: number;
  size: number;
  /** Bông bay chủ yếu theo phương ngang theo gió, chỉ hơi trôi lên/xuống nhẹ */
  vx: number;
  vy: number;
  /** Sóng bồng bềnh theo gió */
  bobAmp: number;
  bobFreq: number;
  bobPhase: number;
  secondaryFreq: number;
  secondaryPhase: number;
  /** Độ nghiêng nền và độ lắc theo cơn gió */
  baseAngle: number;
  swayRock: number;
  opacity: number;
  spriteIndex: number;
  tier: 0 | 1 | 2;
}

function resolveDark(tone: SeedTone): boolean {
  if (tone === 'light') return true;
  if (tone === 'warm') return false;
  return typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
}

/**
 * Vẽ sẵn 3 biến thể sprite hạt bồ công anh / bông lau (offscreen canvas 96×96):
 * gồm hạt giọt thon ở đáy, cuống mảnh và chùm lông tơ xòe dạng dù cong mềm tự nhiên.
 */
function createSeedSprites(palette: SeedPalette): HTMLCanvasElement[] {
  const sprites: HTMLCanvasElement[] = [];
  const canvasSize = 96;
  const half = canvasSize / 2;

  /* 3 biến thể độ xòe & số sợi tơ để các bông trên màn hình không giống hệt nhau */
  const variants = [
    { rays: 13, spread: 1.25, len: 26, stemLen: 22, curveBias: 0.08 },
    { rays: 11, spread: 1.05, len: 24, stemLen: 24, curveBias: -0.06 },
    { rays: 15, spread: 1.38, len: 25, stemLen: 20, curveBias: 0.04 },
  ] as const;

  for (const v of variants) {
    const offscreen = document.createElement('canvas');
    offscreen.width = canvasSize;
    offscreen.height = canvasSize;
    const ctx = offscreen.getContext('2d');
    if (!ctx) continue;

    ctx.save();
    /* Điểm hội tụ của chùm lông tơ nằm hơi lệch lên trên tâm */
    const crownX = half;
    const crownY = half - 2;

    /* 1. Quầng bông mờ siêu nhẹ phía sau chùm lông tơ tạo độ xốp tự nhiên */
    const haloGrad = ctx.createRadialGradient(crownX, crownY - v.len * 0.48, 2, crownX, crownY - v.len * 0.48, v.len * 1.15);
    haloGrad.addColorStop(0, palette.halo);
    haloGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = haloGrad;
    ctx.beginPath();
    ctx.arc(crownX, crownY - v.len * 0.48, v.len * 1.15, 0, Math.PI * 2);
    ctx.fill();

    /* 2. Các sợi tơ mảnh xòe dạng dù, hơi cong nhẹ ở đầu sợi */
    ctx.lineCap = 'round';
    for (let i = 0; i < v.rays; i++) {
      const t = i / (v.rays - 1);
      const angle = -Math.PI / 2 + (t - 0.5) * v.spread * 2;
      /* Độ dài hơi chênh lệch giữa sợi giữa và sợi rìa cho tự nhiên */
      const lengthFactor = 0.84 + 0.16 * Math.cos((t - 0.5) * Math.PI) + ((i % 3) - 1) * 0.04;
      const rayLen = v.len * lengthFactor;

      const endX = crownX + Math.cos(angle) * rayLen;
      const endY = crownY + Math.sin(angle) * rayLen;
      const ctrlAngle = angle + (t - 0.5) * 0.22 + v.curveBias;
      const ctrlX = crownX + Math.cos(ctrlAngle) * (rayLen * 0.58);
      const ctrlY = crownY + Math.sin(ctrlAngle) * (rayLen * 0.58);

      ctx.strokeStyle = palette.filament;
      ctx.lineWidth = i % 2 === 0 ? 0.9 : 0.72;
      ctx.beginPath();
      ctx.moveTo(crownX, crownY);
      ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
      ctx.stroke();

      /* Nhánh tơ siêu nhỏ ở đầu sợi tạo cảm giác bông lau mềm */
      ctx.fillStyle = palette.filamentTip;
      ctx.beginPath();
      ctx.arc(endX, endY, 0.9, 0, Math.PI * 2);
      ctx.fill();
    }

    /* 3. Cuống mảnh nối từ chùm lông xuống hạt */
    const seedTopY = crownY + v.stemLen;
    ctx.strokeStyle = palette.stem;
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(crownX, crownY);
    ctx.quadraticCurveTo(crownX + v.curveBias * 12, crownY + v.stemLen * 0.55, crownX, seedTopY);
    ctx.stroke();

    /* 4. Hạt giọt thon nhỏ ở đáy */
    ctx.fillStyle = palette.seedBody;
    ctx.beginPath();
    ctx.moveTo(crownX, seedTopY - 0.5);
    ctx.quadraticCurveTo(crownX - 2.3, seedTopY + 3.5, crownX, seedTopY + 8.5);
    ctx.quadraticCurveTo(crownX + 2.3, seedTopY + 3.5, crownX, seedTopY - 0.5);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
    sprites.push(offscreen);
  }

  return sprites;
}

function createSeed(
  width: number,
  height: number,
  depth: SeedDepth,
  spriteCount: number,
  randomX: boolean,
): Seed {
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
    tier === 0 ? 22 + Math.random() * 6 : tier === 1 ? 30 + Math.random() * 8 : 38 + Math.random() * 10;
  /* Gió thổi ngang nhẹ nhàng từ trái sang phải */
  const vx =
    tier === 0 ? 16 + Math.random() * 10 : tier === 1 ? 24 + Math.random() * 14 : 34 + Math.random() * 16;
  const opacity =
    tier === 0 ? 0.45 + Math.random() * 0.2 : tier === 1 ? 0.68 + Math.random() * 0.2 : 0.84 + Math.random() * 0.14;

  return {
    x: randomX ? Math.random() * width : -size - Math.random() * 64,
    y: height * 0.08 + Math.random() * height * 0.82,
    size,
    vx,
    /* Hơi bồng lên hoặc hạ xuống rất chậm */
    vy: -4 + Math.random() * 9,
    bobAmp: tier === 0 ? 10 + Math.random() * 8 : tier === 1 ? 15 + Math.random() * 11 : 20 + Math.random() * 14,
    bobFreq: 0.45 + Math.random() * 0.4,
    bobPhase: Math.random() * Math.PI * 2,
    secondaryFreq: 0.95 + Math.random() * 0.55,
    secondaryPhase: Math.random() * Math.PI * 2,
    /* Hơi nghiêng về phía trước theo chiều gió (0.25..0.6 rad) */
    baseAngle: 0.22 + Math.random() * 0.36,
    swayRock: 0.16 + Math.random() * 0.16,
    opacity,
    spriteIndex: Math.floor(Math.random() * Math.max(1, spriteCount)),
    tier,
  };
}

/**
 * Hiệu ứng hạt bồ công anh / bông lau bay ngang nhẹ theo gió vùng cao trên `<canvas>` (60fps).
 * Tự thích ứng màu sắc theo light/dark mode (`tone="auto"`), tự tạm dừng khi khuất màn hình
 * hoặc khi người dùng bật "giảm chuyển động".
 */
export function DriftingSeeds({
  depth = 'all',
  tone = 'auto',
  density = 1,
  className,
}: DriftingSeedsProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const lightSprites = createSeedSprites(SEED_PALETTES.light);
    const warmSprites = createSeedSprites(SEED_PALETTES.warm);
    if (lightSprites.length === 0 || warmSprites.length === 0) return;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let seeds: Seed[] = [];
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

      /* Giữ mật độ thoáng vừa mắt (đủ rõ nét trên cả thẻ nhỏ lẫn banner lớn) */
      const isMobile = width < 640;
      const ratio = depth === 'front' ? 0.3 : depth === 'back' ? 0.7 : 1;
      const rawCount = Math.round(((width * height) / 42000) * density * ratio);
      const minCount = depth === 'front' ? (isMobile ? 3 : 4) : isMobile ? 8 : 12;
      const maxCount = depth === 'front' ? (isMobile ? 6 : 8) : isMobile ? 16 : 24;
      const targetCount = Math.max(minCount, Math.min(maxCount, rawCount));

      if (seeds.length === 0) {
        seeds = Array.from({ length: targetCount }, () => createSeed(width, height, depth, lightSprites.length, true));
      } else if (seeds.length < targetCount) {
        while (seeds.length < targetCount) {
          seeds.push(createSeed(width, height, depth, lightSprites.length, true));
        }
      } else {
        seeds.length = targetCount;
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
      const activeSprites = isDark ? lightSprites : warmSprites;

      ctx.clearRect(0, 0, width, height);

      /* Cơn gió thoảng nhẹ: khi gió mạnh lên, bông lướt nhanh hơn & hơi nâng bổng */
      const gust = Math.max(0, Math.sin(elapsed * 0.35) * 0.7 + Math.sin(elapsed * 0.82) * 0.3);

      for (let i = 0; i < seeds.length; i++) {
        const s = seeds[i];

        const bobWave = Math.sin(elapsed * s.bobFreq + s.bobPhase);
        const bobVel =
          Math.cos(elapsed * s.bobFreq + s.bobPhase) * s.bobAmp * 0.65 +
          Math.sin(elapsed * s.secondaryFreq + s.secondaryPhase) * s.bobAmp * 0.25;

        const gustSpeed = gust * (s.tier === 0 ? 10 : s.tier === 1 ? 16 : 22);
        const gustLift = -gust * (s.tier === 0 ? 5 : 9);

        s.x += (s.vx + gustSpeed) * dt;
        s.y += (s.vy + bobVel + gustLift) * dt;

        /* Hết khung → tái sinh mượt bên mép trái */
        if (s.x > width + s.size * 1.6 || s.y < -s.size * 2 || s.y > height + s.size * 2) {
          seeds[i] = createSeed(width, height, depth, activeSprites.length, false);
          continue;
        }

        /* Mờ dần sát mép trái/phải và trên/dưới */
        const fadeLeft = Math.min(1, Math.max(0, (s.x + s.size) / (width * 0.08 + s.size)));
        const fadeRight = Math.min(1, Math.max(0, (width + s.size - s.x) / (width * 0.1 + s.size)));
        const fadeVertical = Math.min(
          1,
          Math.max(0, Math.min(s.y + s.size * 0.5, height - s.y + s.size * 0.5) / 40),
        );
        const alpha = s.opacity * fadeLeft * fadeRight * fadeVertical;
        if (alpha <= 0.015) continue;

        /* Nghiêng mình theo cơn gió & nhịp bồng bềnh */
        const angle = s.baseAngle + gust * 0.28 + bobWave * s.swayRock;
        const sprite = activeSprites[s.spriteIndex];

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(s.x, s.y);
        ctx.rotate(angle);
        ctx.drawImage(sprite, -s.size / 2, -s.size / 2, s.size, s.size);
        ctx.restore();
      }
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
