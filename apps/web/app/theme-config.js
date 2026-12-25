export const THEME_STORAGE_KEY = 'ks-theme-v1';
export const THEME_CHANGE_EVENT = 'ks-theme-change';

const bundled = ['DM Sans', 'Plus Jakarta Sans', 'Noto Sans Devanagari'];
function fontStack(name) {
  const family = bundled.includes(name) ? name + ' Variable' : name;
  return `'${family}', 'Noto Sans Devanagari Variable', system-ui, sans-serif`;
}

export const FONT_OPTIONS = [
  { id: 'Inter', label: 'Inter', category: 'Pulse Studio Sans', weights: '400;500;600;700;800' },
  { id: 'Plus Jakarta Sans', label: 'Plus Jakarta Sans', category: 'Editorial UI', weights: '400;500;600;700;800' },
  { id: 'DM Sans', label: 'DM Sans', category: 'Clean Geometric', weights: '400;500;600;700' },
  { id: 'Manrope', label: 'Manrope', category: 'Modern Display', weights: '500;600;700;800' },
  { id: 'Poppins', label: 'Poppins', category: 'Friendly Rounded', weights: '400;500;600;700' },
  { id: 'Outfit', label: 'Outfit', category: 'Contemporary', weights: '400;500;600;700;800' },
  { id: 'Space Grotesk', label: 'Space Grotesk', category: 'Tech & Bold', weights: '400;500;600;700' },
  { id: 'Playfair Display', label: 'Playfair Display', category: 'Classic Serif', weights: '500;600;700;800' },
  { id: 'Nunito', label: 'Nunito', category: 'Soft & Warm', weights: '400;600;700;800' },
  { id: 'Rubik', label: 'Rubik', category: 'Crisp Square', weights: '400;500;600;700' },
  { id: 'Noto Sans Devanagari', label: 'Noto Sans Devanagari', category: 'Hindi / Bilingual', weights: '400;500;600;700;800' },
];

export const DESIGN_STYLES = [
  {
    id: 'modern',
    name: 'Modern',
    description: 'Subtle gradients, sculpted corners, and theme-colored depth.',
    radiusScale: 1,
    shadowDepth: 'elevated',
  },
  {
    id: 'glass',
    name: 'Glassmorphism',
    description: 'Frosted glass, transparent layers, smooth backdrop blur.',
    radiusScale: 1,
    shadowDepth: 'elevated',
  },
  {
    id: 'neumorphism',
    name: 'Neumorphism',
    description: 'Soft raised surfaces and gently extruded inset fields.',
    radiusScale: 1.15,
    shadowDepth: 'subtle',
  },
  {
    id: 'clay',
    name: 'Claymorphism',
    description: 'Puffy cards, rounded corners, playful soft pastel depth.',
    radiusScale: 1.45,
    shadowDepth: 'elevated',
  },
  {
    id: 'minimal',
    name: 'Minimal',
    description: 'Quiet flat surfaces, crisp hairline borders, no shadows.',
    radiusScale: 0.45,
    shadowDepth: 'none',
  },
];

export const DEFAULT_THEME = {
  presetId: 'pulse',
  designStyle: 'modern',
  colorScheme: 'light',
  // Pulse Studio signature palette
  cream: '#f7f8fc',
  surface: '#ffffff',
  surfaceTint: '#f1f2f8',
  topbarBg: '#ffffff',
  dockBg: '#181a2a',
  howBg: '#eef0fa',
  brand: '#6258e8',
  brandHover: '#5147d6',
  accent: '#16876a',
  accentSoft: '#e4f4ef',
  ink: '#23243a',
  inkSoft: '#414563',
  muted: '#667085',
  mutedLight: '#8a94a6',
  border: '#e8e9f1',
  borderStrong: '#d5d8e6',
  heroStart: '#2d2970',
  heroEnd: '#145a4f',
  // Typography
  bodyFont: 'DM Sans',
  headingFont: 'Plus Jakarta Sans',
  fontScale: 1,
  headingTracking: -0.04,
  headingWeight: 800,
  // Appearance & Surfaces
  radiusScale: 1,
  borderWidth: 1,
  shadowDepth: 'elevated',
  glassBlur: 12,
  density: 'comfortable',
  cardGradient: true,
};

export const THEME_PRESETS = [
  {
    id: 'pulse',
    name: 'Pulse Studio',
    tagline: 'Electric indigo, emerald teal & elevated white canvas',
    theme: { ...DEFAULT_THEME },
  },
  {
    id: 'pulse-dark',
    name: 'Pulse Midnight',
    tagline: 'Sleek dark workspace slate (#12131d) with luminous indigo',
    theme: {
      ...DEFAULT_THEME,
      presetId: 'pulse-dark',
      colorScheme: 'dark',
      cream: '#12131d',
      surface: '#1b1d2b',
      surfaceTint: '#252738',
      topbarBg: '#161826',
      dockBg: '#0c0d16',
      howBg: '#1f2233',
      brand: '#7b72f2',
      brandHover: '#8f87f7',
      accent: '#28b48e',
      accentSoft: '#16352f',
      ink: '#eeeefa',
      inkSoft: '#cfd2ea',
      muted: '#a1a3ba',
      mutedLight: '#7a7d99',
      border: '#303247',
      borderStrong: '#434663',
      heroStart: '#232059',
      heroEnd: '#12463d',
      shadowDepth: 'elevated',
    },
  },
  {
    id: 'kaamsang',
    name: 'KaamSang Botanical',
    tagline: 'Signature forest emerald & warm botanical cream',
    theme: {
      ...DEFAULT_THEME,
      presetId: 'kaamsang',
      colorScheme: 'light',
      cream: '#f7f8f2',
      surface: '#ffffff',
      surfaceTint: '#f1f6ec',
      topbarBg: '#ffffff',
      dockBg: '#12281f',
      howBg: '#e5efdb',
      brand: '#1d3d31',
      brandHover: '#295443',
      accent: '#6ea345',
      accentSoft: '#e6f2db',
      ink: '#162b23',
      inkSoft: '#314f43',
      muted: '#5c7164',
      mutedLight: '#7c9183',
      border: '#dfe8da',
      borderStrong: '#c8d8c1',
      heroStart: '#142f24',
      heroEnd: '#2f6647',
      bodyFont: 'DM Sans',
      headingFont: 'Manrope',
    },
  },
  {
    id: 'midnight',
    name: 'Midnight Emerald',
    tagline: 'Deep forest dark mode with luminous lime accent',
    theme: {
      ...DEFAULT_THEME,
      presetId: 'midnight',
      colorScheme: 'dark',
      cream: '#0b1612',
      surface: '#11221b',
      surfaceTint: '#183026',
      topbarBg: '#0d1b15',
      dockBg: '#07100c',
      howBg: '#142920',
      brand: '#6ec46d',
      brandHover: '#84d483',
      accent: '#98db63',
      accentSoft: '#1c3a29',
      ink: '#eef6f0',
      inkSoft: '#c5dacd',
      muted: '#94b2a1',
      mutedLight: '#6e8e7c',
      border: '#244134',
      borderStrong: '#345c4a',
      heroStart: '#0b1d16',
      heroEnd: '#1f4d39',
      shadowDepth: 'elevated',
    },
  },
  {
    id: 'terracotta',
    name: 'Warm Sand & Terracotta',
    tagline: 'Sunlit clay & espresso editorial typography',
    theme: {
      ...DEFAULT_THEME,
      presetId: 'terracotta',
      colorScheme: 'light',
      cream: '#fbf6f0',
      surface: '#ffffff',
      surfaceTint: '#f6ebe0',
      topbarBg: '#ffffff',
      dockBg: '#2c1810',
      howBg: '#f2e2d2',
      brand: '#9f3f24',
      brandHover: '#b84b2c',
      accent: '#d97724',
      accentSoft: '#fcead7',
      ink: '#291711',
      inkSoft: '#53352b',
      muted: '#7a5c50',
      mutedLight: '#9c7f73',
      border: '#ead8c8',
      borderStrong: '#d8beaa',
      heroStart: '#4c1e12',
      heroEnd: '#9f3f24',
      headingFont: 'Plus Jakarta Sans',
      bodyFont: 'Inter',
    },
  },
  {
    id: 'ocean',
    name: 'Crisp Ocean Pro',
    tagline: 'Clean sky slate with cobalt & teal',
    theme: {
      ...DEFAULT_THEME,
      presetId: 'ocean',
      colorScheme: 'light',
      cream: '#f3f7fb',
      surface: '#ffffff',
      surfaceTint: '#e8f1fa',
      topbarBg: '#ffffff',
      dockBg: '#0f1f33',
      howBg: '#e2edf8',
      brand: '#174978',
      brandHover: '#1f5e99',
      accent: '#0d9488',
      accentSoft: '#dbf5f1',
      ink: '#0f2033',
      inkSoft: '#2e4761',
      muted: '#556f8a',
      mutedLight: '#7b94ad',
      border: '#d6e3ef',
      borderStrong: '#b8cde2',
      heroStart: '#0e2c49',
      heroEnd: '#1b5d8c',
      headingFont: 'Outfit',
      bodyFont: 'Inter',
    },
  },
];

export function sanitizeTheme(raw) {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_THEME };
  const merged = { ...DEFAULT_THEME, ...raw };
  merged.fontScale = clampNumber(Number(merged.fontScale), 0.85, 1.2, 1);
  merged.headingTracking = clampNumber(Number(merged.headingTracking), -0.07, 0.04, -0.04);
  merged.headingWeight = [600, 700, 800].includes(Number(merged.headingWeight)) ? Number(merged.headingWeight) : 700;
  merged.radiusScale = clampNumber(Number(merged.radiusScale), 0, 1.8, 1);
  merged.borderWidth = clampNumber(Number(merged.borderWidth), 0.5, 3, 1);
  merged.glassBlur = clampNumber(Number(merged.glassBlur), 0, 28, 12);
  if (!['modern', 'glass', 'neumorphism', 'clay', 'minimal'].includes(merged.designStyle)) {
    merged.designStyle = 'modern';
  }
  if (!['light', 'dark', 'light dark'].includes(merged.colorScheme)) {
    merged.colorScheme = 'light';
  }
  if (!['none', 'subtle', 'elevated', 'dramatic'].includes(merged.shadowDepth)) {
    merged.shadowDepth = 'elevated';
  }
  if (!['compact', 'comfortable', 'spacious'].includes(merged.density)) {
    merged.density = 'comfortable';
  }
  merged.cardGradient = Boolean(merged.cardGradient);
  return merged;
}

function clampNumber(val, min, max, fallback) {
  if (!Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, val));
}

export function hexToRgbTuple(hex) {
  if (typeof hex !== 'string') return '98 88 232';
  const cleaned = hex.replace('#', '').trim();
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((c) => c + c)
          .join('')
      : cleaned;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return '98 88 232';
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `${r} ${g} ${b}`;
}

export function getRelativeLuminance(hex) {
  const tuple = hexToRgbTuple(hex).split(' ').map(Number);
  const [r, g, b] = tuple.map((c) => {
    const srgb = c / 255;
    return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function getContrastRatio(hexA, hexB) {
  const l1 = getRelativeLuminance(hexA);
  const l2 = getRelativeLuminance(hexB);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (bright + 0.05) / (dark + 0.05);
}

export function pickReadableText(bgHex) {
  const lum = getRelativeLuminance(bgHex);
  return lum > 0.36 ? '#12131d' : '#ffffff';
}

export function buildThemeCssVariables(rawTheme) {
  const t = sanitizeTheme(rawTheme);
  const isDark = t.colorScheme === 'dark';
  const brandRgb = hexToRgbTuple(t.brand);

  const shadowMap = {
    none: {
      sm: 'none',
      md: 'none',
      lg: 'none',
    },
    subtle: {
      sm: `0 4px 16px rgb(${isDark ? '0 0 0 / 0.28' : `${brandRgb} / 0.07`})`,
      md: `0 10px 28px rgb(${isDark ? '0 0 0 / 0.38' : `${brandRgb} / 0.11`})`,
      lg: `0 22px 52px rgb(${isDark ? '0 0 0 / 0.56' : '16 24 40 / 0.16'})`,
    },
    elevated: {
      sm: '0 2px 0 var(--border-strong), 0 5px 12px rgb(15 23 55 / .07)',
      md: `0 3px 0 var(--border-strong), 0 12px 26px rgb(14 22 55 / ${isDark ? .36 : .10})`,
      lg: `0 4px 0 var(--border-strong), 0 20px 46px rgb(14 22 55 / ${isDark ? .6 : .17})`,
    },
    dramatic: {
      sm: `0 10px 28px rgb(${isDark ? '0 0 0 / 0.5' : `${brandRgb} / 0.16`})`,
      md: `0 20px 48px rgb(${isDark ? '0 0 0 / 0.64' : `${brandRgb} / 0.22`})`,
      lg: `0 32px 72px rgb(${isDark ? '0 0 0 / 0.78' : '16 24 40 / 0.3'})`,
    },
  }[t.shadowDepth];

  const densityMap = {
    compact: { pad: '0.85rem', gap: '0.75rem', sectionY: '1.5rem' },
    comfortable: { pad: '1.25rem', gap: '1.15rem', sectionY: '2rem' },
    spacious: { pad: '1.55rem', gap: '1.45rem', sectionY: '2.75rem' },
  }[t.density];

  const style = t.designStyle || 'modern';
  const gradientSurface = `linear-gradient(145deg, color-mix(in oklab, ${t.brand} 4%, ${t.surface}), ${t.surface} 52%, color-mix(in oklab, ${t.accent} 4%, ${t.surface}))`;
  const gradientSoft = `linear-gradient(135deg, color-mix(in oklab, ${t.brand} 11%, ${t.surface}), color-mix(in oklab, ${t.accent} 7%, ${t.surface}))`;
  const gradientAction = `linear-gradient(115deg, ${t.brand}, color-mix(in oklab, ${t.brand} 78%, ${t.accent}))`;
  const gradientPage = `radial-gradient(ellipse at 85% 0%, color-mix(in oklab, ${t.brand} ${isDark ? 12 : 7}%, transparent), transparent 55%), ${t.cream}`;

  const designSurface =
    style === 'glass'
      ? `color-mix(in oklab, ${t.surface} 84%, transparent)`
      : style === 'neumorphism'
      ? t.cream
      : style === 'clay'
      ? `color-mix(in oklab, ${t.brand} 6%, ${t.surface})`
      : style === 'minimal'
      ? t.surface
      : t.cardGradient
      ? gradientSurface
      : t.surface;

  const designShadow =
    style === 'neumorphism'
      ? `4px 4px 10px color-mix(in oklab, ${t.cream} 86%, #000), -4px -4px 10px color-mix(in oklab, ${t.cream} 78%, #fff)`
      : style === 'clay'
      ? `0 8px 20px color-mix(in oklab, ${t.brand} 12%, transparent), inset 2px 2px 4px rgb(255 255 255 / ${isDark ? 0.08 : 0.65}), inset -2px -2px 4px rgb(0 0 0 / 0.06)`
      : style === 'glass'
      ? shadowMap.sm
      : style === 'minimal'
      ? 'none'
      : shadowMap.md;

  const designBlur = style === 'glass' ? `blur(${Math.max(10, t.glassBlur)}px)` : 'none';
  const designInputShadow =
    style === 'neumorphism'
      ? `inset 2px 2px 4px color-mix(in oklab, ${t.cream} 88%, #000), inset -2px -2px 4px color-mix(in oklab, ${t.cream} 80%, #fff)`
      : 'none';

  const brandContrast = pickReadableText(t.brand);
  const dockContrast = pickReadableText(t.dockBg);

  return {
    '--color-scheme': t.colorScheme,
    '--ink': t.ink,
    '--ink-soft': t.inkSoft,
    '--muted': t.muted,
    '--muted-light': t.mutedLight,
    '--cream': t.cream,
    '--surface': t.surface,
    '--surface-tint': t.surfaceTint,
    '--border': t.border,
    '--border-strong': t.borderStrong,
    '--brand': t.brand,
    '--brand-hover': t.brandHover,
    '--brand-contrast': brandContrast,
    '--accent': t.accent,
    '--accent-soft': t.accentSoft,
    '--topbar-bg': `rgb(${hexToRgbTuple(t.topbarBg)} / 0.9)`,
    '--dock-bg': `rgb(${hexToRgbTuple(t.dockBg)} / 0.92)`,
    '--dock-ink': dockContrast,
    '--how-bg': t.howBg,
    '--gradient-surface': gradientSurface,
    '--gradient-soft': gradientSoft,
    '--gradient-action': gradientAction,
    '--gradient-page': gradientPage,
    '--design-surface': designSurface,
    '--design-shadow': designShadow,
    '--design-blur': designBlur,
    '--design-input-shadow': designInputShadow,
    '--card-bg': designSurface,
    '--hero-gradient-start': t.heroStart,
    '--hero-gradient-end': t.heroEnd,
    '--shadow-sm': shadowMap.sm,
    '--shadow-md': shadowMap.md,
    '--shadow-lg': shadowMap.lg,
    '--radius-sm': `${(0.625 * t.radiusScale).toFixed(3)}rem`,
    '--radius-md': `${(0.875 * t.radiusScale).toFixed(3)}rem`,
    '--radius-lg': `${(1 * t.radiusScale).toFixed(3)}rem`,
    '--border-width': `${t.borderWidth}px`,
    '--glass-blur': `${t.glassBlur}px`,
    '--font-body': fontStack(t.bodyFont),
    '--font-heading': fontStack(t.headingFont),
    '--font-scale': `${t.fontScale}`,
    '--heading-tracking': `${t.headingTracking}em`,
    '--heading-weight': `${t.headingWeight}`,
    '--card-pad': densityMap.pad,
    '--grid-gap': densityMap.gap,
    '--section-y': densityMap.sectionY,
  };
}

export function ensureGoogleFontsLoaded(headingFont, bodyFont) {
  if (typeof document === 'undefined') return;
  const families = new Set([headingFont, bodyFont].filter(name => name && !bundled.includes(name)));
  if (!families.size) return;
  const specs = Array.from(families).map((name) => {
    const match = FONT_OPTIONS.find((item) => item.id === name);
    const weights = match?.weights || '400;500;600;700';
    return `family=${encodeURIComponent(name).replace(/%20/g, '+')}:wght@${weights}`;
  });
  const href = `https://fonts.googleapis.com/css2?${specs.join('&')}&display=swap`;
  let link = document.getElementById('ks-dynamic-fonts');
  if (!link) {
    link = document.createElement('link');
    link.id = 'ks-dynamic-fonts';
    link.rel = 'stylesheet';
    document.head.appendChild(link);
  }
  if (link.href !== href) {
    link.href = href;
  }
}

export function applyThemeToDocument(rawTheme) {
  if (typeof document === 'undefined') return sanitizeTheme(rawTheme);
  const theme = sanitizeTheme(rawTheme);
  const vars = buildThemeCssVariables(theme);
  const root = document.documentElement;

  Object.entries(vars).forEach(([key, value]) => {
    root.style.setProperty(key, value);
  });

  root.dataset.themeMode = theme.colorScheme;
  root.dataset.themePreset = theme.presetId || 'custom';
  root.dataset.designStyle = theme.designStyle || 'modern';

  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute('content', theme.colorScheme);
  }

  ensureGoogleFontsLoaded(theme.headingFont, theme.bodyFont);
  return theme;
}

export function loadSavedTheme() {
  if (typeof window === 'undefined') return { ...DEFAULT_THEME };
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_THEME };
    return sanitizeTheme(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_THEME };
  }
}

export function saveTheme(theme, { broadcast = true } = {}) {
  const sanitized = applyThemeToDocument(theme);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(sanitized));
    } catch {
      // Ignore storage errors
    }
    if (broadcast) {
      window.dispatchEvent(new CustomEvent(THEME_CHANGE_EVENT, { detail: sanitized }));
    }
  }
  return sanitized;
}

export function switchLightDarkMode(targetMode) {
  if (!['light', 'dark'].includes(targetMode)) return loadSavedTheme();
  const current = loadSavedTheme();
  if (current.colorScheme === targetMode) return current;

  const palette =
    targetMode === 'dark'
      ? {
          colorScheme: 'dark',
          cream: '#12131d',
          surface: '#1b1d2b',
          surfaceTint: '#252738',
          topbarBg: '#161826',
          dockBg: '#0c0d16',
          howBg: '#1f2233',
          ink: '#eeeefa',
          inkSoft: '#cfd2ea',
          muted: '#a1a3ba',
          mutedLight: '#7a7d99',
          border: '#303247',
          borderStrong: '#434663',
          accentSoft: '#16352f',
        }
      : {
          colorScheme: 'light',
          cream: '#f7f8fc',
          surface: '#ffffff',
          surfaceTint: '#f1f2f8',
          topbarBg: '#ffffff',
          dockBg: '#181a2a',
          howBg: '#eef0fa',
          ink: '#23243a',
          inkSoft: '#414563',
          muted: '#667085',
          mutedLight: '#8a94a6',
          border: '#e8e9f1',
          borderStrong: '#d5d8e6',
          accentSoft: '#e4f4ef',
        };

  return saveTheme({
    ...current,
    ...palette,
    presetId: targetMode === 'dark' && current.presetId === 'pulse' ? 'pulse-dark' : targetMode === 'light' && current.presetId === 'pulse-dark' ? 'pulse' : current.presetId,
  });
}

export function resetSavedTheme() {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(THEME_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  const applied = applyThemeToDocument(DEFAULT_THEME);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(THEME_CHANGE_EVENT, { detail: applied }));
  }
  return applied;
}

export function buildThemeCssExport(rawTheme) {
  const vars = buildThemeCssVariables(rawTheme);
  const lines = Object.entries(vars).map(([k, v]) => `  ${k}: ${v};`);
  return `:root {\n${lines.join('\n')}\n}\n`;
}
