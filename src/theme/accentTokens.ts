import { findAccentPreset, normalizeAccent } from './accents';
import { getContrastRatio, mixColors } from './colorUtils';
import type { Palette } from './tokens';

/** The tokens that follow the user's accent. */
export type AccentTokens = {
  accent: string;
  onAccent: string;
  accentSoft: string;
  accentInk: string;
  focus: string;
};

const WHITE = '#ffffff';
const BLACK = '#000000';
// Dark text on an accent fill, the design system's dark `on-accent`.
const ON_ACCENT_DARK_INK = '#06122a';

const MIN_TEXT_CONTRAST = 4.5;
// Text in the accent color aims higher than the minimum, so it stays clear on tinted fills too.
const INK_TARGET_CONTRAST = 6;
const MIN_FOCUS_CONTRAST = 3;
const SOFT_SHARE_LIGHT = 0.1;
const SOFT_SHARE_DARK = 0.16;
const ADJUST_STEP = 0.02;
// Share of the accent in the surface of the tinted scoreboard: only a hint, so the card stays nearly neutral
// and the green and red change pill reads the same with every accent
const TINT_SURFACE_SHARE_LIGHT = 0.045;
const TINT_SURFACE_SHARE_DARK = 0.07;
// Share of the accent in the hairline and dividers of the accent tinted scoreboard
const TINT_LINE_SHARE_LIGHT = 0.14;
const TINT_LINE_SHARE_DARK = 0.18;
// Share of the accent in the empty part of bars on the tinted scoreboard
const TINT_TRACK_SHARE_LIGHT = 0.12;
const TINT_TRACK_SHARE_DARK = 0.16;

/**
 * Moves `color` toward `target` in small steps until it has `minContrast` against every background.
 * Returns `target` itself when no step is enough.
 */
function adjustUntilContrast(color: string, target: string, backgrounds: string[], minContrast: number) {
  for (let share = 0; share <= 1; share += ADJUST_STEP) {
    const candidate = mixColors(target, color, share);

    if (backgrounds.every((background) => getContrastRatio(candidate, background) >= minContrast)) {
      return candidate;
    }
  }

  return target;
}

/** White or dark ink on an accent fill, whichever has more contrast. Pure black only if neither reaches 4.5:1. */
function pickOnAccent(accent: string) {
  const white = getContrastRatio(WHITE, accent);
  const ink = getContrastRatio(ON_ACCENT_DARK_INK, accent);

  if (Math.max(white, ink) >= MIN_TEXT_CONTRAST) {
    return white >= ink ? WHITE : ON_ACCENT_DARK_INK;
  }

  return getContrastRatio(WHITE, accent) >= getContrastRatio(BLACK, accent) ? WHITE : BLACK;
}

/** The accent as it is shown in a theme: a preset's tuned color, or the pick (lightened in dark if needed). */
function resolveAccent(saved: string, isDark: boolean, palette: Palette) {
  const preset = findAccentPreset(saved);

  if (preset) return isDark ? preset.dark : preset.light;
  if (!isDark) return saved;

  return adjustUntilContrast(saved, WHITE, [palette.surface], MIN_TEXT_CONTRAST);
}

/**
 * Derives accent, onAccent, accentSoft, accentInk and focus for a saved accent in one theme.
 * Presets use their tuned pair; custom colors are kept as picked in light and lightened in dark.
 * Text colors are adjusted until they reach the contrast targets above.
 */
export function deriveAccentTokens(savedAccent: string, isDark: boolean, palette: Palette): AccentTokens {
  const saved = normalizeAccent(savedAccent);
  const accent = resolveAccent(saved, isDark, palette);
  const accentSoft = mixColors(accent, palette.surface, isDark ? SOFT_SHARE_DARK : SOFT_SHARE_LIGHT);
  const accentInk = adjustUntilContrast(
    accent,
    isDark ? WHITE : BLACK,
    [palette.surface, accentSoft],
    INK_TARGET_CONTRAST,
  );

  const accentFitsFocus =
    getContrastRatio(accent, palette.canvas) >= MIN_FOCUS_CONTRAST &&
    getContrastRatio(accent, palette.surface) >= MIN_FOCUS_CONTRAST;

  return {
    accent,
    onAccent: pickOnAccent(accent),
    accentSoft,
    accentInk,
    focus: !isDark && accentFitsFocus ? accent : accentInk,
  };
}

/** Surface of the accent tinted scoreboard, for the app and the widgets: lighter than `accentSoft`. */
export function getTintSurface(accent: string, surface: string, isDark: boolean) {
  return mixColors(accent, surface, isDark ? TINT_SURFACE_SHARE_DARK : TINT_SURFACE_SHARE_LIGHT);
}

/** Hairline and divider on the accent tinted scoreboard, for the app and the widgets. */
export function getTintLine(accent: string, surface: string, isDark: boolean) {
  return mixColors(accent, surface, isDark ? TINT_LINE_SHARE_DARK : TINT_LINE_SHARE_LIGHT);
}

/** Empty part of a bar (goal, record) on the accent tinted scoreboard. */
export function getTintTrack(accent: string, surface: string, isDark: boolean) {
  return mixColors(accent, surface, isDark ? TINT_TRACK_SHARE_DARK : TINT_TRACK_SHARE_LIGHT);
}
