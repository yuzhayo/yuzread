import type { LibraryAppearanceRole } from '../../../../ShellHost.js';

// LOGIC AND CALCULATIONS — pure palette generation. The section owns the swatches and save
// workflow; this file turns chosen colors into every Library color role without React or native
// access. The chosen accent stays as the accent; derived text and surface tones carry contrast.
export interface LibraryPaletteGeneration {
  values: Record<string, string>;
  errors: string[];
}

interface Rgb {
  r: number;
  g: number;
  b: number;
  a: number;
}
interface Hsl {
  h: number;
  s: number;
  l: number;
}

const colorPattern = /^#([\da-f]{6})([\da-f]{2})?$/i;
const toneFields = [
  'fill',
  'text',
  'border',
  'hoverFill',
  'hoverText',
  'activeFill',
  'activeText',
  'focus',
  'disabledText',
  'disabledFill',
  'ring',
  'shadow',
  'backdrop',
  'accent',
  'track',
  'thumb',
] as const;
type ToneField = (typeof toneFields)[number];
const toneNames = [
  'transparent',
  'surfaceBase',
  'surfaceSunken',
  'surfaceRaised',
  'surfaceSoft',
  'border',
  'textPrimary',
  'textMuted',
  'textDisabled',
  'accent',
  'accentStrong',
  'accentSoft',
  'accentTint',
  'onAccent',
  'focus',
  'secondaryStrong',
  'tertiaryStrong',
  'error',
  'shadow',
  'backdrop',
  'track',
  'thumb',
] as const;
type ToneName = (typeof toneNames)[number];

function parseColor(value: string): Rgb | null {
  const match = colorPattern.exec(value);
  if (!match) return null;
  const hex = match[1];
  if (!hex) return null;
  const alpha = match[2];
  return {
    r: Number.parseInt(hex.slice(0, 2), 16),
    g: Number.parseInt(hex.slice(2, 4), 16),
    b: Number.parseInt(hex.slice(4, 6), 16),
    a: alpha ? Number.parseInt(alpha, 16) / 255 : 1,
  };
}
function toHex({ r, g, b }: Rgb): string {
  const hex = (value: number) => value.toString(16).padStart(2, '0');
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}
function rgbToHsl({ r, g, b }: Rgb): Hsl {
  const red = r / 255,
    green = g / 255,
    blue = b / 255,
    max = Math.max(red, green, blue),
    min = Math.min(red, green, blue),
    delta = max - min;
  let h = 0;
  if (delta !== 0) {
    if (max === red) h = ((green - blue) / delta) % 6;
    else if (max === green) h = (blue - red) / delta + 2;
    else h = (red - green) / delta + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const l = (max + min) / 2,
    s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1));
  return { h, s, l };
}
function hslToRgb({ h, s, l }: Hsl): Rgb {
  const c = (1 - Math.abs(2 * l - 1)) * s,
    x = c * (1 - Math.abs(((h / 60) % 2) - 1)),
    m = l - c / 2;
  let red = 0,
    green = 0,
    blue = 0;
  if (h < 60) {
    red = c;
    green = x;
  } else if (h < 120) {
    red = x;
    green = c;
  } else if (h < 180) {
    green = c;
    blue = x;
  } else if (h < 240) {
    green = x;
    blue = c;
  } else if (h < 300) {
    red = x;
    blue = c;
  } else {
    red = c;
    blue = x;
  }
  return {
    r: Math.round((red + m) * 255),
    g: Math.round((green + m) * 255),
    b: Math.round((blue + m) * 255),
    a: 1,
  };
}
function over(foreground: Rgb, background: Rgb): Rgb {
  const alpha = foreground.a;
  return {
    r: Math.round(foreground.r * alpha + background.r * (1 - alpha)),
    g: Math.round(foreground.g * alpha + background.g * (1 - alpha)),
    b: Math.round(foreground.b * alpha + background.b * (1 - alpha)),
    a: 1,
  };
}
function relativeLuminance({ r, g, b }: Rgb): number {
  const channel = (value: number) => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}
export function contrastRatio(foreground: string, background: string): number {
  const fg = parseColor(foreground),
    bg = parseColor(background);
  if (!fg || !bg) return 0;
  const base = bg.a === 1 ? bg : over(bg, { r: 255, g: 255, b: 255, a: 1 }),
    visible = over(fg, base),
    first = relativeLuminance(visible),
    second = relativeLuminance(base);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}
function ensureContrast(
  foreground: string,
  backgrounds: readonly string[],
  minimum: number,
): string | null {
  if (backgrounds.every((background) => contrastRatio(foreground, background) >= minimum))
    return foreground;
  const rgb = parseColor(foreground);
  if (!rgb) return null;
  const hsl = rgbToHsl(rgb);
  for (let step = 1; step <= 100; step++) {
    const distance = step / 100;
    for (const l of [hsl.l - distance, hsl.l + distance]) {
      if (l < 0 || l > 1) continue;
      const candidate = toHex(hslToRgb({ ...hsl, l }));
      if (backgrounds.every((background) => contrastRatio(candidate, background) >= minimum))
        return candidate;
    }
  }
  for (const candidate of ['#000000', '#ffffff'])
    if (backgrounds.every((background) => contrastRatio(candidate, background) >= minimum))
      return candidate;
  return null;
}
function bestTextOn(background: string, minimum: number): string | null {
  const rgb = parseColor(background);
  if (!rgb) return null;
  const hsl = rgbToHsl(rgb),
    dark = toHex(hslToRgb({ h: hsl.h, s: Math.min(0.35, Math.max(0.12, hsl.s * 0.6)), l: 0.12 })),
    light = toHex(hslToRgb({ h: hsl.h, s: Math.min(0.2, hsl.s), l: 0.98 })),
    chosen = contrastRatio(dark, background) >= contrastRatio(light, background) ? dark : light;
  return contrastRatio(chosen, background) >= minimum
    ? chosen
    : ensureContrast(chosen, [background], minimum);
}
const toneFieldSet = new Set<string>(toneFields);
const isToneField = (value: string): value is ToneField => toneFieldSet.has(value);

const roleTones: Record<string, Partial<Record<ToneField, ToneName>>> = {
  window: { fill: 'surfaceBase' },
  caption: { fill: 'surfaceSunken' },
  captionButton: {
    text: 'textPrimary',
    fill: 'surfaceSunken',
    hoverText: 'accentStrong',
    hoverFill: 'accentTint',
    activeFill: 'accentSoft',
    focus: 'focus',
  },
  closeButton: {
    text: 'textPrimary',
    fill: 'surfaceSunken',
    hoverText: 'accentStrong',
    hoverFill: 'accentTint',
    activeFill: 'accentSoft',
    focus: 'focus',
  },
  sidebar: { fill: 'surfaceSunken' },
  nav: {
    text: 'textPrimary',
    fill: 'transparent',
    hoverText: 'accentStrong',
    hoverFill: 'accentTint',
    activeFill: 'accent',
    activeText: 'onAccent',
    focus: 'focus',
    disabledText: 'textDisabled',
    disabledFill: 'surfaceSunken',
  },
  divider: {
    fill: 'border',
    hoverFill: 'accentSoft',
    activeFill: 'accentSoft',
    focus: 'focus',
  },
  grip: { fill: 'textMuted' },
  actionBand: { fill: 'surfaceSunken' },
  selectedTitle: { text: 'textPrimary', fill: 'transparent' },
  actionButton: {
    text: 'textPrimary',
    fill: 'surfaceSunken',
    border: 'border',
    hoverText: 'accentStrong',
    hoverFill: 'accentTint',
    activeFill: 'accentSoft',
    focus: 'focus',
    disabledText: 'textDisabled',
    disabledFill: 'surfaceSunken',
  },
  sortOption: {
    text: 'textPrimary',
    fill: 'surfaceRaised',
    hoverFill: 'accentTint',
    activeFill: 'accentSoft',
  },
  browseBody: { fill: 'surfaceBase' },
  browseCover: {
    fill: 'surfaceRaised',
    border: 'border',
    ring: 'secondaryStrong',
    focus: 'focus',
  },
  history: { fill: 'surfaceBase' },
  historyTitle: { text: 'textPrimary' },
  coverPanel: { fill: 'surfaceSunken' },
  titleCover: { fill: 'surfaceRaised', border: 'border', focus: 'focus' },
  detailPanel: { fill: 'surfaceBase' },
  mangaTitle: { text: 'textPrimary', fill: 'transparent' },
  titleButton: {
    text: 'textPrimary',
    fill: 'surfaceRaised',
    border: 'border',
    hoverText: 'accentStrong',
    hoverFill: 'accentTint',
    activeFill: 'accentSoft',
    focus: 'focus',
    disabledText: 'textDisabled',
    disabledFill: 'surfaceSunken',
  },
  chapterPanel: { fill: 'surfaceBase' },
  chapterHead: { text: 'textPrimary', fill: 'surfaceSunken', focus: 'focus' },
  chapterRow: { text: 'textPrimary', fill: 'surfaceBase' },
  chapterStripe: { fill: 'surfaceSunken' },
  chapterScroll: { text: 'textMuted' },
  settings: { fill: 'surfaceBase' },
  card: { fill: 'surfaceRaised', border: 'border' },
  cardHeader: {
    text: 'textPrimary',
    fill: 'surfaceSunken',
    hoverFill: 'accentTint',
    focus: 'focus',
  },
  cardBody: { fill: 'surfaceRaised' },
  fieldLabel: { text: 'textPrimary', fill: 'transparent', border: 'border' },
  fieldValue: { text: 'textPrimary', fill: 'surfaceSunken' },
  settingsButton: {
    text: 'textPrimary',
    fill: 'surfaceRaised',
    hoverText: 'accentStrong',
    hoverFill: 'accentTint',
    activeFill: 'accent',
    activeText: 'onAccent',
    focus: 'focus',
    disabledText: 'textDisabled',
    disabledFill: 'surfaceSunken',
  },
  settingsInput: { text: 'textPrimary', fill: 'surfaceRaised', focus: 'focus' },
  groupHeading: { text: 'textPrimary', fill: 'transparent' },
  groupNames: { text: 'textPrimary', fill: 'transparent' },
  emptyMessage: { text: 'textMuted' },
  errorMessage: { text: 'error' },
  dialog: { fill: 'surfaceRaised', border: 'border', shadow: 'shadow', backdrop: 'backdrop' },
  dialogHeading: { text: 'textPrimary' },
  dialogChoice: { text: 'textPrimary', accent: 'secondaryStrong' },
  dialogButton: {
    text: 'textPrimary',
    fill: 'surfaceSunken',
    border: 'border',
    hoverText: 'accentStrong',
    hoverFill: 'accentTint',
    activeFill: 'accentSoft',
    focus: 'focus',
  },
  editorHeading: { text: 'textMuted' },
  previewSurface: { text: 'textPrimary', fill: 'surfaceSunken', border: 'border' },
  editSelection: { ring: 'focus' },
  swatch: { border: 'border', focus: 'focus' },
  opacityControl: { text: 'textPrimary', accent: 'tertiaryStrong' },
  scrollbar: { track: 'track', thumb: 'thumb' },
};
const contrastChecks: readonly [string, string, number][] = [
  ['captionButton.text', 'captionButton.fill', 4.5],
  ['captionButton.text', 'captionButton.activeFill', 4.5],
  ['captionButton.hoverText', 'captionButton.hoverFill', 4.5],
  ['closeButton.text', 'closeButton.fill', 4.5],
  ['closeButton.text', 'closeButton.activeFill', 4.5],
  ['closeButton.hoverText', 'closeButton.hoverFill', 4.5],
  ['nav.text', 'sidebar.fill', 4.5],
  ['nav.text', 'nav.hoverFill', 4.5],
  ['nav.hoverText', 'nav.hoverFill', 4.5],
  ['nav.activeText', 'nav.activeFill', 4.5],
  ['nav.disabledText', 'nav.disabledFill', 4.5],
  ['selectedTitle.text', 'actionBand.fill', 4.5],
  ['actionButton.text', 'actionButton.fill', 4.5],
  ['actionButton.text', 'actionButton.activeFill', 4.5],
  ['actionButton.hoverText', 'actionButton.hoverFill', 4.5],
  ['actionButton.disabledText', 'actionButton.disabledFill', 4.5],
  ['sortOption.text', 'sortOption.fill', 4.5],
  ['sortOption.text', 'sortOption.hoverFill', 4.5],
  ['sortOption.text', 'sortOption.activeFill', 4.5],
  ['historyTitle.text', 'history.fill', 4.5],
  ['mangaTitle.text', 'detailPanel.fill', 4.5],
  ['titleButton.text', 'titleButton.fill', 4.5],
  ['titleButton.text', 'titleButton.activeFill', 4.5],
  ['titleButton.hoverText', 'titleButton.hoverFill', 4.5],
  ['titleButton.disabledText', 'titleButton.disabledFill', 4.5],
  ['chapterHead.text', 'chapterHead.fill', 4.5],
  ['chapterRow.text', 'chapterRow.fill', 4.5],
  ['chapterRow.text', 'chapterStripe.fill', 4.5],
  ['cardHeader.text', 'cardHeader.fill', 4.5],
  ['cardHeader.text', 'cardHeader.hoverFill', 4.5],
  ['fieldLabel.text', 'cardBody.fill', 4.5],
  ['fieldValue.text', 'fieldValue.fill', 4.5],
  ['settingsButton.text', 'settingsButton.fill', 4.5],
  ['settingsButton.hoverText', 'settingsButton.hoverFill', 4.5],
  ['settingsButton.activeText', 'settingsButton.activeFill', 4.5],
  ['settingsButton.disabledText', 'settingsButton.disabledFill', 4.5],
  ['settingsInput.text', 'settingsInput.fill', 4.5],
  ['groupHeading.text', 'cardBody.fill', 4.5],
  ['groupNames.text', 'cardBody.fill', 4.5],
  ['emptyMessage.text', 'cardBody.fill', 4.5],
  ['errorMessage.text', 'cardBody.fill', 4.5],
  ['dialogHeading.text', 'dialog.fill', 4.5],
  ['dialogChoice.text', 'dialog.fill', 4.5],
  ['dialogButton.text', 'dialogButton.fill', 4.5],
  ['dialogButton.text', 'dialogButton.activeFill', 4.5],
  ['dialogButton.hoverText', 'dialogButton.hoverFill', 4.5],
  ['editorHeading.text', 'cardBody.fill', 4.5],
  ['previewSurface.text', 'previewSurface.fill', 4.5],
  ['opacityControl.text', 'cardBody.fill', 4.5],
  ['divider.fill', 'sidebar.fill', 3],
  ['grip.fill', 'sidebar.fill', 3],
  ['nav.focus', 'sidebar.fill', 3],
  ['divider.focus', 'sidebar.fill', 3],
  ['actionButton.focus', 'actionButton.fill', 3],
  ['actionButton.border', 'actionButton.fill', 3],
  ['titleButton.focus', 'titleButton.fill', 3],
  ['titleButton.border', 'titleButton.fill', 3],
  ['browseCover.ring', 'browseBody.fill', 3],
  ['browseCover.ring', 'browseCover.fill', 3],
  ['browseCover.border', 'browseCover.fill', 3],
  ['browseCover.focus', 'browseBody.fill', 3],
  ['titleCover.border', 'titleCover.fill', 3],
  ['titleCover.focus', 'coverPanel.fill', 3],
  ['chapterHead.focus', 'chapterHead.fill', 3],
  ['card.border', 'settings.fill', 3],
  ['cardHeader.focus', 'cardHeader.fill', 3],
  ['fieldLabel.border', 'cardBody.fill', 3],
  ['settingsInput.focus', 'settingsInput.fill', 3],
  ['dialog.border', 'dialog.fill', 3],
  ['dialogButton.focus', 'dialogButton.fill', 3],
  ['dialogButton.border', 'dialogButton.fill', 3],
  ['dialogChoice.accent', 'dialog.fill', 3],
  ['editSelection.ring', 'cardBody.fill', 3],
  ['swatch.border', 'cardBody.fill', 3],
  ['swatch.focus', 'cardBody.fill', 3],
  ['opacityControl.accent', 'cardBody.fill', 3],
  ['scrollbar.thumb', 'scrollbar.track', 3],
];

export function generateLibraryPalette(
  swatches: readonly string[],
  roles: readonly LibraryAppearanceRole[],
  variation = 0,
): LibraryPaletteGeneration {
  if (!swatches.length) return { values: {}, errors: ['Add at least one color'] };
  if (!roles.length) return { values: {}, errors: ['Library appearance is unavailable'] };
  if (!Number.isSafeInteger(variation) || variation < 0)
    return { values: {}, errors: ['Invalid palette variation'] };
  const parsed: Rgb[] = [];
  for (const swatch of swatches) {
    if (!/^#[\da-f]{6}$/i.test(swatch)) return { values: {}, errors: ['Colors must use #rrggbb'] };
    const color = parseColor(swatch);
    if (!color) return { values: {}, errors: ['Colors must use #rrggbb'] };
    parsed.push(color);
  }
  const primary = parsed[0];
  if (!primary) return { values: {}, errors: ['Add at least one color'] };
  const secondary = parsed[1] ?? primary,
    tertiary = parsed[2] ?? secondary,
    primaryHsl = rgbToHsl(primary);

  // Alternate light and dark surfaces; the golden-ratio step spreads tint strengths
  // across each range without keeping a history of previously generated palettes.
  const dark = variation % 2 === 1,
    strength = (variation * ((Math.sqrt(5) - 1) / 2)) % 1,
    tint = rgbToHsl(parsed[variation % parsed.length] ?? primary),
    surfaceSaturation = Math.min(0.22, Math.max(0.05, tint.s * 0.32)) + tint.s * 0.28 * strength,
    surface = (lightness: number, saturation = surfaceSaturation) =>
      toHex(hslToRgb({ h: tint.h, s: saturation, l: lightness })),
    baseLightness = dark ? 0.11 + strength * 0.1 : 0.965 - strength * 0.11;
  const surfaceBase = surface(baseLightness),
    surfaceSunken = surface(baseLightness - 0.055),
    surfaceRaised = surface(baseLightness + (dark ? 0.055 : 0.025)),
    surfaceSoft = surface(baseLightness + (dark ? 0.085 : -0.105)),
    accent = toHex(primary),
    accentSaturation = Math.max(0.3, Math.min(0.8, primaryHsl.s * 0.6)),
    accentTint = toHex(hslToRgb({ h: primaryHsl.h, s: accentSaturation, l: dark ? 0.2 : 0.92 })),
    accentSoft = toHex(hslToRgb({ h: primaryHsl.h, s: accentSaturation, l: dark ? 0.27 : 0.84 })),
    border =
      ensureContrast(
        surface(0.62, Math.min(0.3, surfaceSaturation + 0.06)),
        [surfaceBase, surfaceSunken, surfaceRaised],
        3,
      ) ?? surface(0.5),
    textPrimary =
      ensureContrast(
        surface(dark ? 0.93 : 0.14, Math.max(0.25, tint.s * 0.5)),
        [surfaceBase, surfaceSunken, surfaceRaised, surfaceSoft, accentTint, accentSoft],
        4.5,
      ) ?? surface(0.1),
    textMuted =
      ensureContrast(
        surface(dark ? 0.75 : 0.34, Math.max(0.18, tint.s * 0.35)),
        [surfaceBase, surfaceSunken, surfaceRaised, surfaceSoft],
        4.5,
      ) ?? textPrimary,
    textDisabled =
      ensureContrast(
        surface(dark ? 0.65 : 0.46, Math.max(0.12, tint.s * 0.25)),
        [surfaceBase, surfaceSunken, surfaceRaised, surfaceSoft],
        4.5,
      ) ?? textMuted,
    accentStrong =
      ensureContrast(
        accent,
        [surfaceBase, surfaceSunken, surfaceRaised, accentTint, accentSoft],
        4.5,
      ) ?? textPrimary,
    focus =
      ensureContrast(
        accent,
        [surfaceBase, surfaceSunken, surfaceRaised, surfaceSoft, accentTint, accentSoft],
        3,
      ) ?? accentStrong,
    onAccent = bestTextOn(accent, 4.5) ?? textPrimary,
    secondaryStrong =
      ensureContrast(toHex(secondary), [surfaceBase, surfaceRaised, surfaceSunken], 3) ?? focus,
    tertiaryStrong =
      ensureContrast(toHex(tertiary), [surfaceBase, surfaceRaised], 3) ?? secondaryStrong,
    error =
      ensureContrast(
        toHex(hslToRgb({ h: 0, s: 0.65, l: 0.36 })),
        [surfaceBase, surfaceRaised, surfaceSunken],
        4.5,
      ) ?? textPrimary,
    track = surfaceSunken,
    thumb = ensureContrast(textMuted, [track], 3) ?? textMuted;
  const tones: Record<ToneName, string> = {
    transparent: '#00000000',
    surfaceBase,
    surfaceSunken,
    surfaceRaised,
    surfaceSoft,
    border,
    textPrimary,
    textMuted,
    textDisabled,
    accent,
    accentStrong,
    accentSoft,
    accentTint,
    onAccent,
    focus,
    secondaryStrong,
    tertiaryStrong,
    error,
    shadow: '#00000066',
    backdrop: '#00000073',
    track,
    thumb,
  };
  const values: Record<string, string> = {},
    errors: string[] = [];
  for (const role of roles) {
    const mapping = roleTones[role.id];
    for (const [field, initial] of Object.entries(role.defaults)) {
      if (typeof initial !== 'string') continue;
      if (!isToneField(field) || !mapping?.[field]) {
        errors.push(`No palette assignment for ${role.id}.${field}`);
        continue;
      }
      values[`${role.id}.${field}`] = tones[mapping[field]];
    }
  }
  for (const [foreground, background, minimum] of contrastChecks) {
    const fg = values[foreground],
      bg = values[background];
    if (!fg || !bg) {
      errors.push(`Missing palette pair ${foreground} / ${background}`);
      continue;
    }
    const ratio = contrastRatio(fg, bg);
    if (ratio < minimum)
      errors.push(`${foreground} on ${background} is ${ratio.toFixed(2)}:1; needs ${minimum}:1`);
  }
  return { values, errors };
}
