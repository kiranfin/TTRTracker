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
  // Softer than near black (about 14:1 on white), like current system text colors
  ink: '#222b3a',
  inkMuted: '#4f5a6d',
  inkSubtle: '#5f6a7d',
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
  // An off white instead of near white (about 12.7:1 on surface), so text does not glare in the dark
  ink: '#d5dce6',
  inkMuted: '#a6b1c2',
  inkSubtle: '#8a97ab',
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
