import { deriveAccentTokens, type AccentTokens } from './accentTokens';
import { getPalette, type Palette } from './tokens';

export type AppColors = Palette &
  AccentTokens & {
    // Base color of drop shadows on plain views
    shadow: string;
  };

const SHADOW_COLOR = '#000000';

/** All colors of one theme for the saved accent: the design system palette plus the tokens derived from it. */
export function createColors(isDark: boolean, savedAccent: string): AppColors {
  const palette = getPalette(isDark);
  const accentTokens = deriveAccentTokens(savedAccent, isDark, palette);

  return {
    ...palette,
    ...accentTokens,
    shadow: SHADOW_COLOR,
  };
}
