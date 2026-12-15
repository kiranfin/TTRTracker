import { ACCENT_PRESETS, DEFAULT_ACCENT, findAccentPreset, migrateLegacyAccent, normalizeAccent } from './accents';
import { deriveAccentTokens } from './accentTokens';
import { getContrastRatio } from './colorUtils';
import { darkPalette, lightPalette, type Palette } from './tokens';

const THEMES: { name: string; isDark: boolean; palette: Palette }[] = [
  { name: 'light', isDark: false, palette: lightPalette },
  { name: 'dark', isDark: true, palette: darkPalette },
];

// Deterministic pseudo random colors, plus the extremes that are hardest for contrast.
function sampleCustomColors(count: number) {
  let seed = 20261215;
  const next = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed;
  };

  const random = Array.from({ length: count }, () => `#${(next() & 0xffffff).toString(16).padStart(6, '0')}`);

  return [...random, '#facc15', '#111827', '#000000', '#ffffff', '#808080', '#888888', '#767676', '#f3f4f6'];
}

describe('accent presets', () => {
  it('starts with table blue as the default', () => {
    expect(DEFAULT_ACCENT).toBe('#1a5cd6');
    expect(ACCENT_PRESETS).toHaveLength(7);
  });

  it('finds a preset by its saved light color', () => {
    expect(findAccentPreset('#C2410C')?.id).toBe('orange');
    expect(findAccentPreset('#facc15')).toBeUndefined();
  });
});

describe('migrateLegacyAccent', () => {
  it.each([
    ['#2563eb', '#1a5cd6'],
    ['#0f766e', '#0b6f7c'],
    ['#7c3aed', '#6d3fd1'],
    ['#ea580c', '#c2410c'],
    ['#16a34a', '#11753a'],
    ['#db2777', '#b8216b'],
    ['#2563EB', '#1a5cd6'],
    ['blue', '#1a5cd6'],
    ['green', '#11753a'],
    ['pink', '#b8216b'],
    ['orange', '#c2410c'],
    ['default', '#1a5cd6'],
  ])('maps %s to the preset %s', (saved, preset) => {
    expect(migrateLegacyAccent(saved)).toBe(preset);
  });

  it('keeps every other saved color unchanged', () => {
    expect(migrateLegacyAccent('#facc15')).toBe('#facc15');
    expect(migrateLegacyAccent('#2563ec')).toBe('#2563ec');
  });

  it('falls back to the default for a missing value', () => {
    expect(migrateLegacyAccent(null)).toBe(DEFAULT_ACCENT);
    expect(migrateLegacyAccent('   ')).toBe(DEFAULT_ACCENT);
  });
});

describe('normalizeAccent', () => {
  it('lower cases and expands hex colors', () => {
    expect(normalizeAccent('#ABC')).toBe('#aabbcc');
    expect(normalizeAccent(' #FACC15 ')).toBe('#facc15');
  });

  it('replaces invalid values with the default', () => {
    expect(normalizeAccent('not a color')).toBe(DEFAULT_ACCENT);
    expect(normalizeAccent(undefined)).toBe(DEFAULT_ACCENT);
  });
});

describe.each(THEMES)('accent tokens in $name', ({ isDark, palette }) => {
  const presetColors = ACCENT_PRESETS.map((preset) => preset.light);

  it.each([...presetColors, ...sampleCustomColors(60)])('keeps text readable for %s', (saved) => {
    const tokens = deriveAccentTokens(saved, isDark, palette);

    expect(getContrastRatio(tokens.onAccent, tokens.accent)).toBeGreaterThanOrEqual(4.5);
    expect(getContrastRatio(tokens.accentInk, palette.surface)).toBeGreaterThanOrEqual(4.5);
    expect(getContrastRatio(tokens.accentInk, tokens.accentSoft)).toBeGreaterThanOrEqual(4.5);
    expect(getContrastRatio(tokens.focus, palette.surface)).toBeGreaterThanOrEqual(3);
    expect(getContrastRatio(tokens.focus, palette.canvas)).toBeGreaterThanOrEqual(3);
  });

  it('uses the tuned color of each preset', () => {
    ACCENT_PRESETS.forEach((preset) => {
      const tokens = deriveAccentTokens(preset.light, isDark, palette);

      expect(tokens.accent).toBe(isDark ? preset.dark : preset.light);
    });
  });
});

describe('custom accents', () => {
  it('keeps the pick in light and lightens it on dark surfaces', () => {
    const light = deriveAccentTokens('#111827', false, lightPalette);
    const dark = deriveAccentTokens('#111827', true, darkPalette);

    expect(light.accent).toBe('#111827');
    expect(getContrastRatio(dark.accent, darkPalette.surface)).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps a bright pick unchanged in dark', () => {
    expect(deriveAccentTokens('#facc15', true, darkPalette).accent).toBe('#facc15');
  });
});

describe('palette contrast', () => {
  describe.each(THEMES)('$name', ({ isDark, palette }) => {
    it('keeps ink text at 4.5:1 on every neutral surface', () => {
      (['ink', 'inkMuted', 'inkSubtle'] as const).forEach((text) => {
        (['canvas', 'surface', 'surfaceSunken'] as const).forEach((background) => {
          expect(getContrastRatio(palette[text], palette[background])).toBeGreaterThanOrEqual(4.5);
        });
      });
    });

    it('keeps meaningful borders at 3:1 on canvas and surface', () => {
      expect(getContrastRatio(palette.lineStrong, palette.canvas)).toBeGreaterThanOrEqual(3);
      expect(getContrastRatio(palette.lineStrong, palette.surface)).toBeGreaterThanOrEqual(3);
    });

    it('keeps text at 4.5:1 on the accent tinted scoreboard for every accent', () => {
      [...ACCENT_PRESETS.map((preset) => preset.light), ...sampleCustomColors(40)].forEach((saved) => {
        const { accentSoft, accentInk } = deriveAccentTokens(saved, isDark, palette);

        (['ink', 'inkMuted'] as const).forEach((text) => {
          expect(getContrastRatio(palette[text], accentSoft)).toBeGreaterThanOrEqual(4.5);
        });
        expect(getContrastRatio(accentInk, accentSoft)).toBeGreaterThanOrEqual(4.5);
      });
    });

    it('keeps status text at 4.5:1 on its soft background', () => {
      const pairs = [
        ['positive', 'positiveSoft'],
        ['negative', 'negativeSoft'],
        ['warning', 'warningSoft'],
        ['live', 'liveSoft'],
      ] as const;

      pairs.forEach(([text, background]) => {
        expect(getContrastRatio(palette[text], palette[background])).toBeGreaterThanOrEqual(4.5);
      });
    });

    it('keeps status text at 4.5:1 on the surface', () => {
      (['positive', 'negative', 'warning', 'live', 'rival'] as const).forEach((text) => {
        expect(getContrastRatio(palette[text], palette.surface)).toBeGreaterThanOrEqual(4.5);
      });
    });
  });
});
