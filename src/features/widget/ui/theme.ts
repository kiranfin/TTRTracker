'use no memo';

import { deriveAccentTokens, getTintLine, getTintSurface } from '@/src/theme/accentTokens';
import { mixColors } from '@/src/theme/colorUtils';
import { getPalette } from '@/src/theme/tokens';

// Spacing and type sizes of the widgets, from the shared CSS of the design canvas. Widgets do not know `color-mix`,
// so the mixes are computed here (mixColors). The colors themselves are the design system palette.

export const RADIUS = 24;
// Padding: 14 top and bottom, 16 left and right. A one-row widget has 12 and 14.
export const PAD_V = 14;
export const PAD_H = 16;
export const PAD_V_ONE_ROW = 12;
export const PAD_H_ONE_ROW = 14;

export const FONT = {
  num1: 44,
  num2: 36,
  num3: 28,
  num4: 20,
  num5: 15,
  title: 14,
  label: 12,
  meta: 11,
} as const;

export type SurfaceKind = 'tint' | 'surface';

export type Surface = {
  kind: SurfaceKind;
  background: string;
  text: string;
  muted: string;
  line: string;
  // Color of the heading (label): muted on the tint, accent ink on the surface
  label: string;
  // Accent as text on the background (adjusted for contrast)
  accentText: string;
  pillBg: string;
  pillText: string;
  buttonBg: string;
  buttonText: string;
  // Tiles (date, crest) and the highlighted own row
  tileBg: string;
  tileText: string;
  rowBg: string;
  segWon: string;
  segLost: string;
  segOpen: string;
  // Empty track of bars and ring, vertical rule and the border of the loss dots
  track: string;
  verticalRule: string;
  dotLost: string;
  up: string;
  down: string;
  live: string;
  // Dot before "Live"
  liveDot: string;
};

/**
 * The background of a widget. The accent `tint` (like the scoreboard in the app) shows data about the user (TTR,
 * combo, season), the plain `surface` shows club and league things and the goal. Both follow the system theme.
 */
export function getSurface(kind: SurfaceKind, dark: boolean, savedAccent: string): Surface {
  const palette = getPalette(dark);
  const accent = deriveAccentTokens(savedAccent, dark, palette);

  if (kind === 'tint') {
    const line = getTintLine(accent.accent, palette.surface, dark);

    return {
      kind,
      background: getTintSurface(accent.accent, palette.surface, dark),
      text: palette.ink,
      muted: palette.inkMuted,
      line,
      label: palette.inkMuted,
      accentText: accent.accentInk,
      pillBg: palette.positiveSoft,
      pillText: palette.positive,
      buttonBg: accent.accent,
      buttonText: accent.onAccent,
      tileBg: palette.surface,
      tileText: accent.accentInk,
      rowBg: palette.surface,
      segWon: accent.accent,
      segLost: mixColors(accent.accent, palette.surface, 0.32),
      segOpen: line,
      track: line,
      verticalRule: line,
      dotLost: palette.inkMuted,
      up: palette.positive,
      down: palette.negative,
      live: palette.live,
      liveDot: palette.live,
    };
  }

  return {
    kind,
    background: palette.surface,
    text: palette.ink,
    muted: palette.inkMuted,
    line: palette.line,
    label: accent.accentInk,
    accentText: accent.accentInk,
    pillBg: accent.accentSoft,
    pillText: accent.accentInk,
    buttonBg: accent.accent,
    buttonText: accent.onAccent,
    tileBg: accent.accentSoft,
    tileText: accent.accentInk,
    rowBg: accent.accentSoft,
    segWon: accent.accent,
    segLost: mixColors(accent.accent, palette.surface, 0.32),
    segOpen: palette.line,
    track: palette.line,
    verticalRule: palette.line,
    dotLost: palette.inkMuted,
    up: palette.positive,
    down: palette.negative,
    live: palette.live,
    liveDot: palette.live,
  };
}
