export const DEFAULT_THEME_ID = 'sapphire-mist';

function normalizeHex(hex) {
  const clean = String(hex || '').trim().replace('#', '');
  if (clean.length === 3) {
    return `#${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`.toUpperCase();
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return `#${clean.toUpperCase()}`;
  }
  return '#1D8CF8';
}

export function hexToRgbChannels(hex) {
  const norm = normalizeHex(hex).slice(1);
  return [
    parseInt(norm.slice(0, 2), 16),
    parseInt(norm.slice(2, 4), 16),
    parseInt(norm.slice(4, 6), 16),
  ];
}

export function hexToCssRgb(hex) {
  const [r, g, b] = hexToRgbChannels(hex);
  return `${r}, ${g}, ${b}`;
}

export function hexToVec3(hex) {
  const [r, g, b] = hexToRgbChannels(hex);
  return [r / 255, g / 255, b / 255];
}

export function hexRgba(hex, alpha) {
  return `rgba(${hexToCssRgb(hex)}, ${alpha})`;
}

function rgbToHsl(r255, g255, b255) {
  const r = r255 / 255;
  const g = g255 / 255;
  const b = b255 / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }

  return [h * 360, s * 100, l * 100];
}

function hslToHex(hDeg, sPct, lPct) {
  const h = (((hDeg % 360) + 360) % 360) / 360;
  const s = Math.min(100, Math.max(0, sPct)) / 100;
  const l = Math.min(100, Math.max(0, lPct)) / 100;

  const hue2rgb = (p, q, tInput) => {
    let t = tInput;
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };

  let r;
  let g;
  let b;
  if (s === 0) {
    r = l;
    g = l;
    b = l;
  } else {
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hue2rgb(p, q, h + 1 / 3);
    g = hue2rgb(p, q, h);
    b = hue2rgb(p, q, h - 1 / 3);
  }

  const toHex = (v) =>
    Math.round(v * 255)
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Generates a calibrated 6-stop (c1-c6) liquid-glass palette from any single hex color.
 */
export function deriveStopsFromHex(baseHex, overrides) {
  const norm = normalizeHex(baseHex);
  const [r, g, b] = hexToRgbChannels(norm);
  const [h, s] = rgbToHsl(r, g, b);
  const isNeutral = s < 10;

  const derived = {
    c1: hslToHex(h, isNeutral ? s : Math.min(90, s * 0.92), 10),
    c2: hslToHex(h, isNeutral ? s : Math.min(88, s * 0.9), 21),
    c3: hslToHex(h, isNeutral ? s : Math.min(86, s * 0.88), 34),
    c4: norm,
    c5: hslToHex(h, isNeutral ? Math.max(12, s) : Math.min(96, Math.max(65, s * 1.05)), 75),
    c6: hslToHex(h, isNeutral ? Math.max(10, s) : Math.min(95, Math.max(55, s)), 95),
  };

  return {
    c1: overrides?.c1 ? normalizeHex(overrides.c1) : derived.c1,
    c2: overrides?.c2 ? normalizeHex(overrides.c2) : derived.c2,
    c3: overrides?.c3 ? normalizeHex(overrides.c3) : derived.c3,
    c4: overrides?.c4 ? normalizeHex(overrides.c4) : derived.c4,
    c5: overrides?.c5 ? normalizeHex(overrides.c5) : derived.c5,
    c6: overrides?.c6 ? normalizeHex(overrides.c6) : derived.c6,
  };
}

export function buildTheme(id, name, stops) {
  const rgbChannels = {
    c1: hexToCssRgb(stops.c1),
    c2: hexToCssRgb(stops.c2),
    c3: hexToCssRgb(stops.c3),
    c4: hexToCssRgb(stops.c4),
    c5: hexToCssRgb(stops.c5),
    c6: hexToCssRgb(stops.c6),
  };

  return {
    id,
    name,
    stops,
    rgbChannels,
    shader: {
      c1: hexToVec3(stops.c1),
      c2: hexToVec3(stops.c2),
      c3: hexToVec3(stops.c3),
      c4: hexToVec3(stops.c4),
      c5: hexToVec3(stops.c5),
      c6: hexToVec3(stops.c6),
    },
    cssVars: {
      '--theme-c1': stops.c1,
      '--theme-c2': stops.c2,
      '--theme-c3': stops.c3,
      '--theme-c4': stops.c4,
      '--theme-c5': stops.c5,
      '--theme-c6': stops.c6,
      '--theme-c1-rgb': rgbChannels.c1,
      '--theme-c2-rgb': rgbChannels.c2,
      '--theme-c3-rgb': rgbChannels.c3,
      '--theme-c4-rgb': rgbChannels.c4,
      '--theme-c5-rgb': rgbChannels.c5,
      '--theme-c6-rgb': rgbChannels.c6,
    },
  };
}

export const BUTTON_THEMES = {
  'sapphire-mist': buildTheme('sapphire-mist', 'Sky Blue (Sapphire Mist)', {
    c1: '#041B38',
    c2: '#09366E',
    c3: '#0E5CAD',
    c4: '#1D8CF8',
    c5: '#7AC4FF',
    c6: '#E9F5FF',
  }),
  'mint-jade': buildTheme('mint-jade', 'Mint Jade', {
    c1: '#03261C',
    c2: '#064C39',
    c3: '#0A7A5C',
    c4: '#10B981',
    c5: '#6EE7B7',
    c6: '#E7FBF3',
  }),
  'cherry-cola': buildTheme('cherry-cola', 'Cherry Cola', {
    c1: '#2B010B',
    c2: '#540012',
    c3: '#8F001A',
    c4: '#D4193C',
    c5: '#FF6B7A',
    c6: '#FFE7EA',
  }),
  'rose-quartz': buildTheme('rose-quartz', 'Rose Quartz', {
    c1: '#36051E',
    c2: '#6B0B3E',
    c3: '#A6135C',
    c4: '#E11D74',
    c5: '#FF7AB6',
    c6: '#FDEBF3',
  }),
  'amethyst-silk': buildTheme('amethyst-silk', 'Amethyst Silk', {
    c1: '#1E0738',
    c2: '#3E106E',
    c3: '#6921B0',
    c4: '#9333EA',
    c5: '#C48BFF',
    c6: '#F4EBFF',
  }),
  'champagne-sunset': buildTheme('champagne-sunset', 'Champagne Sunset', {
    c1: '#331204',
    c2: '#692609',
    c3: '#AD3E0E',
    c4: '#EA6A1F',
    c5: '#FFA96B',
    c6: '#FFF1E6',
  }),
  'midnight-pearl': buildTheme('midnight-pearl', 'Midnight Pearl', {
    c1: '#0B0F1A',
    c2: '#1C2438',
    c3: '#33415C',
    c4: '#5C6F94',
    c5: '#A9B8D4',
    c6: '#EDF1F7',
  }),
};

export function resolveButtonTheme(theme = DEFAULT_THEME_ID, customColor, customStops) {
  if (customColor || customStops) {
    const baseTheme =
      typeof theme === 'string'
        ? (BUTTON_THEMES[theme] ?? BUTTON_THEMES[DEFAULT_THEME_ID]).stops
        : theme ?? BUTTON_THEMES[DEFAULT_THEME_ID].stops;
    const mergedStops = customColor
      ? deriveStopsFromHex(customColor, customStops)
      : { ...baseTheme, ...customStops };
    return buildTheme('custom', 'Custom Theme', mergedStops);
  }

  if (theme && typeof theme === 'object') {
    return buildTheme('custom', 'Custom Theme', theme);
  }

  return (theme && BUTTON_THEMES[theme]) || BUTTON_THEMES[DEFAULT_THEME_ID];
}

export const BUTTON_THEME_LIST = Object.values(BUTTON_THEMES);
