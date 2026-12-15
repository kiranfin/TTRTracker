// Size classes of the widgets by dp, not by cells: every launcher divides the grid differently (Samsung has
// five columns), the width in dp is the only thing that can be compared reliably. Values from the board
// "Main".

export type WidgetWidthClass = 'narrow' | 'mid' | 'wide';
export type WidgetRows = 1 | 2 | 3 | 4;

export type WidgetLayout = {
  // narrow (under 200), medium (200 to 279), wide (from 280)
  w: WidgetWidthClass;
  // one row (under 110), two (under 220), three (under 320), otherwise four
  rows: WidgetRows;
};

const FALLBACK_WIDTH = 324;
const FALLBACK_HEIGHT = 176;

export function getWidgetLayout(width: number, height: number): WidgetLayout {
  const safeWidth = Number.isFinite(width) && width > 0 ? width : FALLBACK_WIDTH;
  const safeHeight = Number.isFinite(height) && height > 0 ? height : FALLBACK_HEIGHT;

  const w: WidgetWidthClass = safeWidth < 200 ? 'narrow' : safeWidth < 280 ? 'mid' : 'wide';
  const rows: WidgetRows = safeHeight < 110 ? 1 : safeHeight < 220 ? 2 : safeHeight < 320 ? 3 : 4;

  return { w, rows };
}

/** Height of the drawn variants in the board (dp), for vertical centering when there is more room. */
export const DESIGN_HEIGHT: Record<WidgetRows, number> = { 1: 80, 2: 176, 3: 272, 4: 368 };

/**
 * Rough width of a text in dp. The widgets do not know the font, so only an estimate, e.g. for the width of a
 * history line next to numbers. Digits are slightly narrower than letters.
 */
export function estimateTextWidth(text: string, fontSize: number, bold = false) {
  const factor = bold ? 0.6 : 0.54;

  return Math.ceil(text.length * fontSize * factor);
}
