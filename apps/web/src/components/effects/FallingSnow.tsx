'use client';

import { useCallback, useEffect, useRef, type MouseEvent } from 'react';
import { cn } from '@/lib/utils';

type SnowTone = 'auto' | 'light' | 'icy';

interface FallingSnowProps {
  /**
   * Giữ tương thích với `FallingPetals`:
   * - `back`: chỉ vẽ tuyết rơi tầng xa/giữa (nằm sau nội dung).
   * - `front`: vẽ tuyết rơi tầng gần (hoặc toàn bộ khi dùng 1 lớp duy nhất).
   * - `all` (mặc định): vẽ đủ 3 tầng trong một canvas duy nhất — tối ưu nhất.
   */
  depth?: 'all' | 'back' | 'front';
  /**
   * `auto` (mặc định): tự nhận light / dark mode.
   * `light`: tuyết trắng sắc nét (cho nền tối / ảnh banner đậm).
   * `icy`: tuyết ánh lam bạc dịu (cho nền sáng kem/trắng).
   */
  tone?: SnowTone;
  /** Bật dải tuyết đọng tích tụ ở đáy khối chứa theo đúng vị trí từng hạt tuyết rơi xuống. */
  snowBank?: boolean;
  /** Chiều cao tối đa của lớp tuyết đọng ở đáy (px). Mặc định `18`. */
  maxPileHeight?: number;
  /** Hệ số mật độ hạt (1 = mặc định dày vừa mắt; tăng giảm tuỳ diện tích banner). */
  density?: number;
  className?: string;
}

interface Flake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  opacity: number;
  twinkle: boolean;
}

interface MeltZone {
  centerCol: number;
  radiusCols: number;
  /** Thời gian tan còn lại (giây) */
  remaining: number;
  duration: number;
}

interface MeltSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
}

const CELL_W = 3;
/** Độ dốc tối đa giữa 2 cột kề nhau (px) — đủ nhỏ để mượt, đủ lớn để giữ mô tuyết nhấp nhô tự nhiên */
const MAX_SLOPE = 2.1;

function resolveDark(tone: SnowTone): boolean {
  if (tone === 'light') return true;
  if (tone === 'icy') return false;
  return typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
}

function createFlake(width: number, height: number, depth: 'all' | 'back' | 'front', randomY: boolean): Flake {
  /* Phân bổ 3 tầng chiều sâu: xa nhỏ rơi chậm, gần to rơi nhanh hơn */
  const roll = Math.random();
  let tier: 0 | 1 | 2;
  if (depth === 'back') {
    tier = roll < 0.58 ? 0 : 1;
  } else if (depth === 'front') {
    tier = 2;
  } else {
    tier = roll < 0.45 ? 0 : roll < 0.82 ? 1 : 2;
  }

  const r =
    tier === 0 ? 0.9 + Math.random() * 0.7 : tier === 1 ? 1.5 + Math.random() * 0.9 : 1.8 + Math.random() * 1.0;
  const vy =
    tier === 0 ? 22 + Math.random() * 16 : tier === 1 ? 38 + Math.random() * 24 : 54 + Math.random() * 28;
  const opacity =
    tier === 0 ? 0.36 + Math.random() * 0.22 : tier === 1 ? 0.56 + Math.random() * 0.2 : 0.42 + Math.random() * 0.22;

  return {
    x: Math.random() * width,
    y: randomY ? Math.random() * height : -r - Math.random() * 24,
    r,
    vy,
    vx: -4 + Math.random() * 10,
    swayAmp: tier === 0 ? 6 + Math.random() * 8 : 10 + Math.random() * 14,
    swayFreq: 0.5 + Math.random() * 0.7,
    phase: Math.random() * Math.PI * 2,
    opacity,
    twinkle: Math.random() < 0.3,
  };
}

/**
 * Cộng tuyết vào đúng cột `col` khi hạt tuyết chạm đáy, lan nhẹ sang các cột lân cận
 * rồi cân bằng độ dốc (angle of repose) để tạo mô tuyết nhấp nhô tự nhiên.
 */
function depositSnow(pile: Float32Array, col: number, amount: number, maxHeight: number) {
  const cols = pile.length;
  if (cols === 0) return;

  const kernel = [0.18, 0.5, 1.0, 0.5, 0.18];
  for (let offset = -2; offset <= 2; offset++) {
    const idx = col + offset;
    if (idx < 0 || idx >= cols) continue;
    pile[idx] = Math.min(maxHeight, pile[idx] + amount * kernel[offset + 2]);
  }

  /* Cân bằng độ dốc cục bộ quanh điểm rơi để không bị gai 1 cột dựng đứng */
  const start = Math.max(0, col - 5);
  const end = Math.min(cols - 2, col + 5);
  for (let pass = 0; pass < 2; pass++) {
    for (let i = start; i <= end; i++) {
      const diff = pile[i] - pile[i + 1];
      if (diff > MAX_SLOPE) {
        const transfer = (diff - MAX_SLOPE) * 0.45;
        pile[i] -= transfer;
        pile[i + 1] = Math.min(maxHeight, pile[i + 1] + transfer);
      } else if (-diff > MAX_SLOPE) {
        const transfer = (-diff - MAX_SLOPE) * 0.45;
        pile[i + 1] -= transfer;
        pile[i] = Math.min(maxHeight, pile[i] + transfer);
      }
    }
  }
}

/**
 * Hiệu ứng tuyết rơi + tích tụ tuyết đọng vật lý trên `<canvas>` (60fps, tự tạm dừng khi khuất màn hình
 * hoặc bật "giảm chuyển động").
 *
 * - Mỗi hạt tuyết chạm đáy tại vị trí `x` sẽ đắp dần vào dải tuyết ở đúng vị trí đó, tạo độ nhấp nhô tự nhiên.
 * - Khi click vào một vị trí trên dải tuyết đọng, chỉ vùng tuyết quanh điểm click đó từ từ tan dần đi,
 *   rồi tuyết rơi tiếp sẽ tự đắp đầy trở lại.
 */
export function FallingSnow({
  depth = 'all',
  tone = 'auto',
  snowBank = false,
  maxPileHeight = 18,
  density = 1,
  className,
}: FallingSnowProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const meltZonesRef = useRef<MeltZone[]>([]);
  const sparksRef = useRef<MeltSpark[]>([]);
  const pileRef = useRef<Float32Array>(new Float32Array(0));
  const sizeRef = useRef({ width: 0, height: 0 });

  /** Click vào vị trí bất kỳ trên dải tuyết đáy → tạo vùng tan dần cục bộ tại đúng điểm đó */
  const handleBankClick = useCallback((event: MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const clickX = event.clientX - rect.left;
    const col = Math.floor(clickX / CELL_W);
    const pile = pileRef.current;

    if (col < 0 || col >= pile.length) return;

    /* Kiểm tra có tuyết quanh vùng click không */
    let localPeak = 0;
    for (let i = Math.max(0, col - 8); i <= Math.min(pile.length - 1, col + 8); i++) {
      if (pile[i] > localPeak) localPeak = pile[i];
    }
    if (localPeak < 0.6) return;

    meltZonesRef.current.push({
      centerCol: col,
      radiusCols: 20, // bán kính tan ~60px mỗi bên
      remaining: 0.9,
      duration: 0.9,
    });

    /* Vài hạt bụi tuyết nhỏ tản nhẹ tại vị trí vừa bấm */
    const baseY = sizeRef.current.height - Math.min(localPeak, maxPileHeight) * 0.5;
    for (let i = 0; i < 12; i++) {
      sparksRef.current.push({
        x: clickX + (Math.random() - 0.5) * 44,
        y: baseY - Math.random() * 6,
        vx: (Math.random() - 0.5) * 32,
        vy: -14 - Math.random() * 26,
        r: 1 + Math.random() * 1.4,
        life: 0.55 + Math.random() * 0.35,
        maxLife: 0.9,
      });
    }
  }, [maxPileHeight]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let flakes: Flake[] = [];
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
      sizeRef.current = { width, height };
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      /* Bảo toàn dữ liệu tuyết đọng khi resize bằng cách nội suy sang mảng mới */
      const nextCols = Math.max(2, Math.ceil(width / CELL_W) + 1);
      const prevPile = pileRef.current;
      const nextPile = new Float32Array(nextCols);
      if (prevPile.length > 1) {
        for (let i = 0; i < nextCols; i++) {
          const srcIdx = Math.min(prevPile.length - 1, Math.floor((i / nextCols) * prevPile.length));
          nextPile[i] = prevPile[srcIdx];
        }
      }
      pileRef.current = nextPile;

      /* Tính số hạt theo diện tích banner (lớp front giữ thưa thoáng để không đè chữ/nút) */
      const isMobile = width < 640;
      const baseCount = Math.round(((width * height) / 4800) * density);
      const minCount = depth === 'front' ? (isMobile ? 10 : 24) : isMobile ? 45 : 100;
      const maxCount = depth === 'front' ? (isMobile ? 22 : 48) : isMobile ? 95 : 220;
      const scaledCount = depth === 'front' ? Math.round(baseCount * 0.22) : baseCount;
      const targetCount = Math.max(minCount, Math.min(maxCount, scaledCount));

      if (flakes.length === 0) {
        flakes = Array.from({ length: targetCount }, () => createFlake(width, height, depth, true));
      } else if (flakes.length < targetCount) {
        while (flakes.length < targetCount) {
          flakes.push(createFlake(width, height, depth, true));
        }
      } else {
        flakes.length = targetCount;
      }
    };

    syncSize();

    const resizeObserver = new ResizeObserver(syncSize);
    resizeObserver.observe(container);

    const intersectionObserver = new IntersectionObserver(
      ([entry]) => {
        isVisible = entry.isIntersecting;
        if (isVisible) {
          lastTime = performance.now();
        }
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
      const pile = pileRef.current;
      const cols = pile.length;

      ctx.clearRect(0, 0, width, height);

      /* 1. Cập nhật vùng đang tan chảy cục bộ (click vào chỗ nào tan từ từ chỗ đó) */
      const zones = meltZonesRef.current;
      for (let z = zones.length - 1; z >= 0; z--) {
        const zone = zones[z];
        zone.remaining -= dt;
        const rate = (maxPileHeight * 1.9 * dt) / zone.duration;
        const start = Math.max(0, zone.centerCol - zone.radiusCols);
        const end = Math.min(cols - 1, zone.centerCol + zone.radiusCols);

        for (let c = start; c <= end; c++) {
          const dist = Math.abs(c - zone.centerCol) / zone.radiusCols;
          const falloff = Math.cos(dist * (Math.PI / 2));
          pile[c] = Math.max(0, pile[c] - rate * falloff * falloff);
        }

        if (zone.remaining <= 0) {
          zones.splice(z, 1);
        }
      }

      /* 2. Vẽ & cập nhật từng hạt tuyết */
      const flakeColor = isDark ? '255, 255, 255' : '150, 188, 224';
      for (let i = 0; i < flakes.length; i++) {
        const flake = flakes[i];
        flake.y += flake.vy * dt;
        flake.x += (flake.vx + Math.sin(elapsed * flake.swayFreq + flake.phase) * flake.swayAmp) * dt;

        /* Bọc ngang để tuyết không bị hụt ở 2 mép trái/phải */
        if (flake.x < -8) flake.x = width + 8;
        else if (flake.x > width + 8) flake.x = -8;

        const col = Math.max(0, Math.min(cols - 1, Math.floor(flake.x / CELL_W)));
        const groundY = snowBank ? height - pile[col] : height + flake.r;

        if (flake.y >= groundY) {
          if (snowBank) {
            /* Mỗi hạt chạm đáy đắp thêm tuyết tại đúng vị trí rơi của nó */
            depositSnow(pile, col, 0.55 + flake.r * 0.48, maxPileHeight);
          }
          /* Tái sinh hạt tuyết ở đỉnh */
          flakes[i] = createFlake(width, height, depth, false);
          continue;
        }

        const twinkleFactor = flake.twinkle ? 0.65 + 0.35 * Math.sin(elapsed * 2.8 + flake.phase) : 1;
        const alpha = flake.opacity * twinkleFactor;

        ctx.beginPath();
        ctx.arc(flake.x, flake.y, flake.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${flakeColor}, ${alpha.toFixed(3)})`;
        ctx.fill();
      }

      /* 3. Vẽ dải tuyết đọng nhấp nhô theo từng cột heightfield */
      if (snowBank && cols > 1) {
        ctx.beginPath();
        ctx.moveTo(0, height);
        ctx.lineTo(0, height - pile[0]);

        for (let i = 1; i < cols; i++) {
          const x = Math.min(width, i * CELL_W);
          const y = height - pile[i];
          const prevX = (i - 1) * CELL_W;
          const prevY = height - pile[i - 1];
          const midX = (prevX + x) * 0.5;
          const midY = (prevY + y) * 0.5;
          ctx.quadraticCurveTo(prevX, prevY, midX, midY);
        }

        ctx.lineTo(width, height - pile[cols - 1]);
        ctx.lineTo(width, height);
        ctx.closePath();

        const grad = ctx.createLinearGradient(0, height - maxPileHeight, 0, height);
        if (isDark) {
          grad.addColorStop(0, '#F5FAFF');
          grad.addColorStop(0.55, '#DCEBFA');
          grad.addColorStop(1, '#C5DCF4');
        } else {
          grad.addColorStop(0, '#FFFFFF');
          grad.addColorStop(0.55, '#DCEAF7');
          grad.addColorStop(1, '#C3DAEF');
        }
        ctx.fillStyle = grad;
        ctx.fill();

        /* Đường viền sáng mảnh trên đỉnh tuyết cho sắc nét giống hiệu ứng mẫu */
        ctx.beginPath();
        ctx.moveTo(0, height - pile[0]);
        for (let i = 1; i < cols; i++) {
          const x = Math.min(width, i * CELL_W);
          const y = height - pile[i];
          const prevX = (i - 1) * CELL_W;
          const prevY = height - pile[i - 1];
          ctx.quadraticCurveTo(prevX, prevY, (prevX + x) * 0.5, (prevY + y) * 0.5);
        }
        ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.85)' : 'rgba(130, 170, 210, 0.55)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      /* 4. Vẽ các hạt bụi tuyết tản nhẹ khi người dùng click làm tan */
      const sparks = sparksRef.current;
      for (let s = sparks.length - 1; s >= 0; s--) {
        const spark = sparks[s];
        spark.life -= dt;
        if (spark.life <= 0) {
          sparks.splice(s, 1);
          continue;
        }
        spark.x += spark.vx * dt;
        spark.y += spark.vy * dt;
        spark.vy += 45 * dt;

        const a = Math.max(0, spark.life / spark.maxLife);
        ctx.beginPath();
        ctx.arc(spark.x, spark.y, spark.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${flakeColor}, ${(a * 0.85).toFixed(3)})`;
        ctx.fill();
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
    };
  }, [depth, density, maxPileHeight, snowBank, tone]);

  return (
    <div
      ref={containerRef}
      className={cn('pointer-events-none absolute inset-0 overflow-hidden motion-reduce:hidden', className)}
    >
      <canvas ref={canvasRef} aria-hidden="true" className="block size-full" />

      {/* Vùng bắt click mỏng sát đáy banner: bấm chỗ nào làm tan dần đúng chỗ đó, không cản nội dung phía trên */}
      {snowBank ? (
        <div
          role="presentation"
          onClick={handleBankClick}
          style={{ height: maxPileHeight + 10 }}
          className="pointer-events-auto absolute inset-x-0 bottom-0 cursor-pointer"
        />
      ) : null}
    </div>
  );
}
