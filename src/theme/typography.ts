import type { TextStyle } from 'react-native';

// Inter (the font of the old design) is the one family of the app, loaded in app/_layout.tsx. Headings and numbers use the display helpers so
// they can get their own face again later without touching every screen.
// Every weight is its own font family, so never set fontWeight: use font('700') or displayFont('600').
const fontFamilies = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  extrabold: 'Inter_800ExtraBold',
} as const;

export type FontWeightToken = '400' | '500' | '600' | '700' | '800' | '900';

// Only 400 to 800 are loaded, so 900 resolves to extra bold.
const familyByWeight: Record<FontWeightToken, string> = {
  '400': fontFamilies.regular,
  '500': fontFamilies.medium,
  '600': fontFamilies.semibold,
  '700': fontFamilies.bold,
  '800': fontFamilies.extrabold,
  '900': fontFamilies.extrabold,
};

/** Text face in the given weight. */
export function font(weight: FontWeightToken = '400'): Pick<TextStyle, 'fontFamily'> {
  return { fontFamily: familyByWeight[weight] };
}

/** Display face in the given weight: headings and numbers. Starts at medium, lighter weights resolve to medium. */
export function displayFont(weight: FontWeightToken = '600'): Pick<TextStyle, 'fontFamily'> {
  return { fontFamily: familyByWeight[weight === '400' ? '500' : weight] };
}

export const tabularNums: Pick<TextStyle, 'fontVariant'> = {
  fontVariant: ['tabular-nums'],
};

/**
 * Display face at a size the caller sets (an avatar's initials, a `size` prop). Prefer `typeStyles`;
 * use this only when the size comes from layout. Line height follows the size.
 */
export function displayText(fontSize: number, weight: FontWeightToken = '600'): TextStyle {
  return { fontSize, lineHeight: Math.round(fontSize * 1.25), ...displayFont(weight) };
}

/** `displayText` with tabular figures, for numbers whose size the caller sets. */
export function numeralText(fontSize: number, weight: FontWeightToken = '600'): TextStyle {
  return { ...displayText(fontSize, weight), ...tabularNums };
}

/** Text styles of the design system. No letter spacing except `overline`. */
export const typeStyles = {
  h1: { fontSize: 32, lineHeight: 36, ...displayFont('700') },
  h2: { fontSize: 26, lineHeight: 30, ...displayFont('700') },
  h3: { fontSize: 22, lineHeight: 28, ...displayFont('600') },
  h4: { fontSize: 19, lineHeight: 24, ...displayFont('600') },
  h5: { fontSize: 17, lineHeight: 22, ...font('600') },
  h6: { fontSize: 15, lineHeight: 20, ...font('600') },

  bodyLg: { fontSize: 18, lineHeight: 26, ...font('400') },
  body: { fontSize: 16, lineHeight: 24, ...font('400') },
  bodyStrong: { fontSize: 16, lineHeight: 24, ...font('600') },
  bodySm: { fontSize: 14, lineHeight: 20, ...font('400') },
  label: { fontSize: 15, lineHeight: 18, ...font('600') },
  caption: { fontSize: 12, lineHeight: 16, ...font('500') },
  overline: { fontSize: 12, lineHeight: 16, letterSpacing: 0.72, textTransform: 'uppercase', ...font('600') },

  // Numerals: display face with tabular figures, so columns and deltas line up.
  numDisplay: { fontSize: 64, lineHeight: 64, ...displayFont('600'), ...tabularNums },
  numXl: { fontSize: 40, lineHeight: 44, ...displayFont('600'), ...tabularNums },
  numLg: { fontSize: 28, lineHeight: 32, ...displayFont('600'), ...tabularNums },
  numMd: { fontSize: 20, lineHeight: 24, ...displayFont('600'), ...tabularNums },
  numRow: { fontSize: 17, lineHeight: 22, ...displayFont('600'), ...tabularNums },
} satisfies Record<string, TextStyle>;
