'use no memo';

import { deriveAccentTokens } from '@/src/theme/accentTokens';
import { mixColors, withAlpha } from '@/src/theme/colorUtils';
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

export type SurfaceKind = 'board' | 'surface';

export type Surface = {
  kind: SurfaceKind;
  background: string;
  text: string;
  muted: string;
  line: string;
  // Color of the heading (label): muted on the board, accent ink on the surface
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
 * The background of a widget. The scoreboard (`board`) shows data about the user (TTR, combo, season), the plain
 * `surface` shows club and league things and the goal. Both follow the system theme; the board is dark in both.
 */
export function getSurface(kind: SurfaceKind, dark: boolean, savedAccent: string): Surface {
  const palette = getPalette(dark);

  if (kind === 'board') {
    return {
      kind,
      background: palette.board,
      text: palette.onBoard,
      muted: palette.boardMuted,
      line: palette.boardLine,
      label: palette.boardMuted,
      accentText: palette.boardAccent,
      pillBg: withAlpha(palette.onBoard, 0.12),
      pillText: palette.boardPositive,
      buttonBg: palette.boardAccent,
      buttonText: palette.board,
      tileBg: withAlpha(palette.onBoard, 0.12),
      tileText: palette.onBoard,
      rowBg: withAlpha(palette.onBoard, 0.12),
      segWon: palette.boardPositive,
      segLost: mixColors(palette.onBoard, palette.board, 0.4),
      segOpen: palette.boardLine,
      track: palette.boardLine,
      verticalRule: palette.boardLine,
      dotLost: palette.boardMuted,
      up: palette.boardPositive,
      down: palette.boardNegative,
      live: palette.boardLive,
      liveDot: palette.boardLive,
    };
  }

  const accent = deriveAccentTokens(savedAccent, dark, palette);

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
