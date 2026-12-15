import { deriveAccentTokens, type AccentTokens } from './accentTokens';
import { withAlpha } from './colorUtils';
import { getPalette, type Palette } from './tokens';

/** Names of the previous theme API, mapped to the new tokens. Phase 5 of the design migration removes them. */
type LegacyColors = {
  background: string;
  text: string;
  card: string;
  border: string;
  muted: string;
  mutedText: string;
  input: string;
  primary: string;
  primaryForeground: string;
  primarySoft: string;
  primarySoftBorder: string;
  secondary: string;
  secondaryText: string;
  destructive: string;
  soft: string;
  orange: string;
  shadow: string;
};

export type AppColors = Palette & AccentTokens & LegacyColors;

const SHADOW_COLOR = '#000000';
const LEGACY_BORDER_ALPHA = 0.28;

/** All colors of one theme for the saved accent: design system tokens plus the legacy aliases. */
export function createColors(isDark: boolean, savedAccent: string): AppColors {
  const palette = getPalette(isDark);
  const accentTokens = deriveAccentTokens(savedAccent, isDark, palette);

  return {
    ...palette,
    ...accentTokens,

    // TODO(design migration, phase 5): remove this alias block once no screen uses the old names.
    background: palette.canvas,
    text: palette.ink,
    card: palette.surface,
    border: palette.line,
    muted: palette.surfaceSunken,
    mutedText: palette.inkMuted,
    input: palette.surfaceSunken,
    primary: accentTokens.accent,
    primaryForeground: accentTokens.onAccent,
    primarySoft: accentTokens.accentSoft,
    primarySoftBorder: withAlpha(accentTokens.accent, LEGACY_BORDER_ALPHA),
    secondary: palette.surfaceSunken,
    secondaryText: palette.ink,
    destructive: palette.negative,
    soft: palette.surfaceSunken,
    orange: palette.rival,
    shadow: SHADOW_COLOR,
  };
}
