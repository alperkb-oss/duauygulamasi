export type ThemeId = 'natural' | 'earth' | 'sky' | 'sage' | 'lavender' | 'sunlight';

export const THEME_IDS: ThemeId[] = ['natural', 'earth', 'sky', 'sage', 'lavender', 'sunlight'];

export const THEMES: { id: ThemeId; nameKey: 'theme.natural' | 'theme.earth' | 'theme.sky' | 'theme.sage' | 'theme.lavender' | 'theme.sunlight'; previewBg: string; previewSurface: string; previewAccent: string }[] = [
  { id: 'natural', nameKey: 'theme.natural', previewBg: '#F8F6EF', previewSurface: '#E8EFE5', previewAccent: '#176E65' },
  { id: 'earth', nameKey: 'theme.earth', previewBg: '#FAF5EC', previewSurface: '#EDE1CF', previewAccent: '#806447' },
  { id: 'sky', nameKey: 'theme.sky', previewBg: '#F3F7FA', previewSurface: '#E0EAF1', previewAccent: '#416D86' },
  { id: 'sage', nameKey: 'theme.sage', previewBg: '#F2F6EF', previewSurface: '#DCE9D8', previewAccent: '#496E50' },
  { id: 'lavender', nameKey: 'theme.lavender', previewBg: '#F7F4FA', previewSurface: '#EAE2F1', previewAccent: '#75618D' },
  { id: 'sunlight', nameKey: 'theme.sunlight', previewBg: '#FFF9EC', previewSurface: '#F3E6C7', previewAccent: '#876B32' },
];

export const THEME_STORAGE_KEY = 'app-theme';

export function isThemeId(value: string | null): value is ThemeId {
  return value !== null && (THEME_IDS as string[]).includes(value);
}

export function applyTheme(id: ThemeId) {
  document.documentElement.setAttribute('data-theme', id);
  document.documentElement.style.colorScheme = 'light';
}

export function getStoredTheme(): ThemeId {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    return isThemeId(stored) ? stored : 'natural';
  } catch {
    return 'natural';
  }
}

export function storeTheme(id: ThemeId) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, id);
  } catch {
    // ignore persistence failures (private mode)
  }
}

export function initTheme(): ThemeId {
  const theme = getStoredTheme();
  applyTheme(theme);
  return theme;
}
