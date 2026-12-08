'use client';

import { useSyncExternalStore } from 'react';
import { readActiveSeason, type SeasonPaletteKey } from '@/lib/season-theme';
import { FallingPetals } from './FallingPetals';
import { TetBlossoms } from './TetBlossoms';
import { SummerSunlight } from './SummerSunlight';
import { DriftingSeeds } from './DriftingSeeds';
import { FallingLeaves } from './FallingLeaves';
import { FallingSnow } from './FallingSnow';
import { ChristmasSnow } from './ChristmasSnow';

type EffectDepth = 'all' | 'back' | 'front';

interface SeasonalEffectProps {
  /** Lớp chiều sâu (`back` nằm sau nội dung, `front` bay trước nội dung, `all` vẽ cả 3 tầng). */
  depth?: EffectDepth;
  /** Hệ số mật độ hiệu ứng (1 = mặc định). */
  density?: number;
  /** Bật dải tuyết đọng vật lý ở đáy container khi ở mùa Đông (`WINTER`). */
  snowBank?: boolean;
  /** Ép cố định một mùa/lễ hội (dùng cho preview); bỏ trống sẽ tự bám `data-season` trên `<html>`. */
  season?: SeasonPaletteKey;
  className?: string;
}

function subscribeSeason(callback: () => void) {
  if (typeof document === 'undefined') return () => {};

  const observer = new MutationObserver(callback);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-season', 'data-season-event'],
  });
  return () => observer.disconnect();
}

function getServerSeason(): SeasonPaletteKey {
  return 'DEFAULT';
}

/**
 * Component điều phối hiệu ứng theo đúng mùa / lễ hội đang bật trên storefront:
 * - `DEFAULT`: không hiệu ứng (giữ giao diện tĩnh mặc định)
 * - `SPRING`: cánh hoa đào phai (`FallingPetals`)
 * - `TET`: đào thắm + mai vàng + mảnh vàng quỳ (`TetBlossoms`)
 * - `SUMMER`: nắng lọc qua kẽ lá / đom đóm đêm hè (`SummerSunlight`) + bông lau bay theo gió (`DriftingSeeds`)
 * - `AUTUMN`: lá thu / lá sau sau chao lượn (`FallingLeaves`)
 * - `WINTER`: tuyết rơi + tuyết đọng vật lý (`FallingSnow`)
 * - `CHRISTMAS`: tuyết tinh thể ren 6 cánh + ánh đèn vàng champagne (`ChristmasSnow`)
 */
export function SeasonalEffect({
  depth = 'back',
  density = 1,
  snowBank = false,
  season: forcedSeason,
  className,
}: SeasonalEffectProps) {
  const observedSeason = useSyncExternalStore(subscribeSeason, readActiveSeason, getServerSeason);
  const activeSeason = forcedSeason ?? observedSeason;

  switch (activeSeason) {
    case 'TET':
      return <TetBlossoms depth={depth} density={density} className={className} />;

    case 'SUMMER':
      return (
        <>
          <SummerSunlight depth={depth} tone="auto" density={density} className={className} />
          <DriftingSeeds depth={depth} tone="auto" density={density * 0.85} className={className} />
        </>
      );

    case 'AUTUMN':
      return <FallingLeaves depth={depth} density={density} className={className} />;

    case 'WINTER':
      return <FallingSnow depth={depth} tone="auto" snowBank={snowBank} density={density} className={className} />;

    case 'CHRISTMAS':
      return <ChristmasSnow depth={depth} tone="auto" density={density} className={className} />;

    case 'SPRING':
      return <FallingPetals depth={depth} density={density} className={className} />;

    case 'DEFAULT':
    default:
      return null;
  }
}
