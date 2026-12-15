import { getContrastRatio } from '@/src/theme/colorUtils';
import { deriveAccentTokens, getTintSurface } from '@/src/theme/accentTokens';
import { darkPalette, lightPalette } from '@/src/theme/tokens';
import { getSurface } from './theme';

const ACCENTS = ['#1a5cd6', '#facc15', '#111827'];
const TEXT_CONTRAST = 4.5;
const ACCENT_TEXT_CONTRAST = 3;

describe('getSurface', () => {
  it('draws the tint like the scoreboard in the app', () => {
    const light = deriveAccentTokens('#facc15', false, lightPalette);
    const dark = deriveAccentTokens('#111827', true, darkPalette);

    expect(getSurface('tint', false, '#facc15').background).toBe(getTintSurface(light.accent, lightPalette.surface, false));
    expect(getSurface('tint', true, '#111827').background).toBe(getTintSurface(dark.accent, darkPalette.surface, true));
  });

  it('draws the plain surface from the surface token and follows the theme', () => {
    expect(getSurface('surface', false, '#1a5cd6').background).toBe(lightPalette.surface);
    expect(getSurface('surface', true, '#1a5cd6').background).toBe(darkPalette.surface);
  });

  it.each(ACCENTS)('keeps text and accent text readable on both surfaces for %s', (accent) => {
    for (const dark of [false, true]) {
      for (const kind of ['tint', 'surface'] as const) {
        const surface = getSurface(kind, dark, accent);

        expect(getContrastRatio(surface.text, surface.background)).toBeGreaterThanOrEqual(TEXT_CONTRAST);
        expect(getContrastRatio(surface.muted, surface.background)).toBeGreaterThanOrEqual(TEXT_CONTRAST);
        expect(getContrastRatio(surface.accentText, surface.background)).toBeGreaterThanOrEqual(ACCENT_TEXT_CONTRAST);
      }
    }
  });
});
