import type { TextStyle } from 'react-native';

// Barlow (text) and Barlow Semi Condensed (display: headings and all numbers) are loaded in app/_layout.tsx.
// Every weight is its own font family, so never set fontWeight: use font('700') or displayFont('600').
export const fontFamilies = {
  text: {
    regular: 'Barlow_400Regular',
    medium: 'Barlow_500Medium',
    semibold: 'Barlow_600SemiBold',
    bold: 'Barlow_700Bold',
  },
  display: {
    medium: 'BarlowSemiCondensed_500Medium',
    semibold: 'BarlowSemiCondensed_600SemiBold',
    bold: 'BarlowSemiCondensed_700Bold',
  },
} as const;

export type FontWeightToken = '400' | '500' | '600' | '700' | '800' | '900';

// Barlow has no heavier cut than bold in the app, so 800 and 900 resolve to bold.
const textFamilyByWeight: Record<FontWeightToken, string> = {
  '400': fontFamilies.text.regular,
  '500': fontFamilies.text.medium,
  '600': fontFamilies.text.semibold,
  '700': fontFamilies.text.bold,
  '800': fontFamilies.text.bold,
  '900': fontFamilies.text.bold,
};

// The display face starts at medium, lighter weights resolve to medium.
const displayFamilyByWeight: Record<FontWeightToken, string> = {
  '400': fontFamilies.display.medium,
  '500': fontFamilies.display.medium,
  '600': fontFamilies.display.semibold,
  '700': fontFamilies.display.bold,
  '800': fontFamilies.display.bold,
  '900': fontFamilies.display.bold,
};

/** Text face (Barlow) in the given weight. */
export function font(weight: FontWeightToken = '400'): Pick<TextStyle, 'fontFamily'> {
  return { fontFamily: textFamilyByWeight[weight] };
}

/** Display face (Barlow Semi Condensed) in the given weight: headings and numbers. */
export function displayFont(weight: FontWeightToken = '600'): Pick<TextStyle, 'fontFamily'> {
  return { fontFamily: displayFamilyByWeight[weight] };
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

// Previous style names, mapped to the closest design system style.
// Phase 5 of the design migration removes `typography` and `numeric`.
export const typography = {
  titleLarge: typeStyles.h2,
  title: typeStyles.h3,
  heading: typeStyles.h2,
  section: typeStyles.h5,
  body: typeStyles.body,
  bodyStrong: typeStyles.bodyStrong,
  meta: typeStyles.bodySm,
  metaStrong: { ...typeStyles.bodySm, ...font('600') },
  label: typeStyles.caption,
  // Small grey heading above lists ("Spieler", "Oktober 2026")
  groupLabel: { ...typeStyles.bodySm, ...font('600') },
  caption: typeStyles.caption,
} satisfies Record<string, TextStyle>;

export const numeric = {
  display: typeStyles.numDisplay,
  hero: typeStyles.numDisplay,
  large: typeStyles.numLg,
  stat: typeStyles.numMd,
  medium: typeStyles.numRow,
  row: typeStyles.numRow,
  small: { ...typeStyles.bodySm, ...displayFont('600'), ...tabularNums },
} satisfies Record<string, TextStyle>;
