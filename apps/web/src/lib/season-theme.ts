import type { StorefrontSeason } from '@repo/shared/storefront-settings';

export type SeasonPaletteKey = StorefrontSeason;

const SEASON_STORAGE_KEY = 'thien-canh-season';
const THEME_STORAGE_KEY = 'theme';

const VALID_SEASON_KEYS = new Set<SeasonPaletteKey>([
  'DEFAULT',
  'SPRING',
  'TET',
  'SUMMER',
  'AUTUMN',
  'WINTER',
  'CHRISTMAS',
]);

function isSeasonPaletteKey(value: string | null | undefined): value is SeasonPaletteKey {
  return Boolean(value && VALID_SEASON_KEYS.has(value as SeasonPaletteKey));
}

/** Đọc chủ đề mùa/lễ hội đang áp dụng trên `<html>` (hoặc từ localStorage nếu chưa gắn). */
export function readActiveSeason(): SeasonPaletteKey {
  if (typeof document === 'undefined') return 'DEFAULT';
  const { season, seasonEvent } = document.documentElement.dataset;
  if (seasonEvent === 'TET' || season === 'TET') return 'TET';
  if (seasonEvent === 'CHRISTMAS' || season === 'CHRISTMAS') return 'CHRISTMAS';
  if (isSeasonPaletteKey(season)) return season;

  try {
    const saved = window.localStorage.getItem(SEASON_STORAGE_KEY);
    if (isSeasonPaletteKey(saved)) return saved;
  } catch {
    // Bỏ qua khi trình duyệt chặn localStorage
  }
  return 'DEFAULT';
}

/** Áp dụng bảng màu mùa/lễ hội lên `<html>` (đồng bộ với selector trong `globals.css`) và lưu lại để giữ qua reload. */
export function applySeasonPalette(key: SeasonPaletteKey, persist = true) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;

  if (key === 'DEFAULT') {
    if (persist) delete root.dataset.season;
    else root.dataset.season = 'DEFAULT';
    delete root.dataset.seasonEvent;
  } else if (key === 'TET') {
    root.dataset.season = 'SPRING';
    root.dataset.seasonEvent = 'TET';
  } else if (key === 'CHRISTMAS') {
    root.dataset.season = 'WINTER';
    root.dataset.seasonEvent = 'CHRISTMAS';
  } else {
    root.dataset.season = key;
    delete root.dataset.seasonEvent;
  }

  if (!persist) return;

  try {
    if (key === 'DEFAULT') {
      window.localStorage.removeItem(SEASON_STORAGE_KEY);
    } else {
      window.localStorage.setItem(SEASON_STORAGE_KEY, key);
    }
  } catch {
    // Bỏ qua khi trình duyệt chặn localStorage
  }
}

/** Khôi phục chế độ sáng/tối và bảng màu mùa đã chọn khi tải lại trang storefront. */
export function rehydrateStoreAppearance(allowDarkMode = true, restoreSeason = true) {
  if (typeof document === 'undefined') return;
  if (!allowDarkMode) document.documentElement.classList.remove('dark');
  try {
    const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (allowDarkMode && savedTheme === 'dark') {
      document.documentElement.classList.add('dark');
    } else if (savedTheme === 'light') {
      document.documentElement.classList.remove('dark');
    }

    const savedSeason = window.localStorage.getItem(SEASON_STORAGE_KEY);
    if (restoreSeason && isSeasonPaletteKey(savedSeason) && savedSeason !== 'DEFAULT') {
      applySeasonPalette(savedSeason);
    }
  } catch {
    // Bỏ qua khi trình duyệt chặn localStorage
  }
}
