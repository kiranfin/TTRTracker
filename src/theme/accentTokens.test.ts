import { ACCENT_PRESETS } from './accents';
import { deriveAccentTokens, getTintSurface } from './accentTokens';
import { getContrastRatio } from './colorUtils';
import { darkPalette, lightPalette } from './tokens';

const MIN_TEXT_CONTRAST = 4.5;
const CUSTOM_ACCENTS = ['#facc15', '#111827', '#f3f4f6', '#0891b2'];
const ACCENTS = [...ACCENT_PRESETS.map((preset) => preset.light), ...CUSTOM_ACCENTS];

const THEMES = [
  { name: 'light', isDark: false, palette: lightPalette },
  { name: 'dark', isDark: true, palette: darkPalette },
];

describe('getTintSurface', () => {
  describe.each(THEMES)('$name theme', ({ isDark, palette }) => {
    it.each(ACCENTS)('stays closer to the surface than the soft accent for %s', (saved) => {
      const { accent, accentSoft } = deriveAccentTokens(saved, isDark, palette);
      const tint = getTintSurface(accent, palette.surface, isDark);

      expect(getContrastRatio(tint, palette.surface)).toBeLessThanOrEqual(getContrastRatio(accentSoft, palette.surface));
    });

    it.each(ACCENTS)('keeps the number, the text and the change readable on %s', (saved) => {
      const { accent, accentInk } = deriveAccentTokens(saved, isDark, palette);
      const tint = getTintSurface(accent, palette.surface, isDark);

      for (const text of [accentInk, palette.ink, palette.inkMuted, palette.positive, palette.negative]) {
        expect(getContrastRatio(text, tint)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
      }
    });
  });
});
