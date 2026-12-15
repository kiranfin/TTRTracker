// Color tokens of the TT Tracker design system, one palette per theme.
// Names are the design system names in camelCase. Values come from the design system's tokens.json.
// Accent dependent tokens (accent, onAccent, accentSoft, accentInk, focus) are not here:
// they follow the user's accent and are derived in `accentTokens.ts`.

export const lightPalette = {
  canvas: '#f3f5f8',
  surface: '#ffffff',
  surfaceRaised: '#ffffff',
  surfaceSunken: '#eaedf2',
  line: '#dde2e9',
  lineStrong: '#7a8597',
  ink: '#0d1626',
  inkMuted: '#4f5a6d',
  inkSubtle: '#5f6a7d',
  board: '#0e1a2e',
  onBoard: '#f4f7fb',
  boardMuted: '#a9b6cb',
  boardLine: '#2a3b57',
  boardAccent: '#5b9bff',
  boardPositive: '#5fe08f',
  boardNegative: '#ff8a80',
  boardLive: '#ff9a5c',
  positive: '#11753a',
  positiveSoft: '#e4f4e9',
  negative: '#c4271f',
  onNegative: '#ffffff',
  negativeSoft: '#fce9e7',
  warning: '#8f5400',
  warningSoft: '#fdf0d9',
  live: '#b83c06',
  liveSoft: '#ffeadb',
  rival: '#c2410c',
  scrim: 'rgba(9, 14, 23, 0.48)',
};

/** Every neutral and status color of the design system. */
export type Palette = { [Key in keyof typeof lightPalette]: string };

export const darkPalette = {
  canvas: '#090e17',
  surface: '#121a27',
  surfaceRaised: '#182233',
  surfaceSunken: '#0d1420',
  line: '#243045',
  lineStrong: '#6f7d95',
  ink: '#eef2f8',
  inkMuted: '#a6b1c2',
  inkSubtle: '#8a97ab',
  board: '#172a4d',
  onBoard: '#f4f7fb',
  boardMuted: '#b3c1d8',
  boardLine: '#2e4673',
  boardAccent: '#7fb0ff',
  boardPositive: '#5fe08f',
  boardNegative: '#ff8a80',
  boardLive: '#ff9a5c',
  positive: '#4fd987',
  positiveSoft: '#0f2a1b',
  negative: '#ff7a70',
  onNegative: '#2a0805',
  negativeSoft: '#3a1613',
  warning: '#f2b34a',
  warningSoft: '#33240b',
  live: '#ff9a5c',
  liveSoft: '#3a1d0b',
  rival: '#ff9a5c',
  scrim: 'rgba(0, 0, 0, 0.6)',
} satisfies Palette;

export function getPalette(isDark: boolean): Palette {
  return isDark ? darkPalette : lightPalette;
}
