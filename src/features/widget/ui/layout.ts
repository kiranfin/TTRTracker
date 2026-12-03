// Größenklassen der Widgets nach dp, nicht nach Zellen: Jeder Launcher teilt das Raster anders (Samsung hat fünf
// Spalten), die Breite in dp ist das Einzige, was sich verlässlich vergleichen lässt. Werte aus dem Board "Main".

export type WidgetWidthClass = 'narrow' | 'mid' | 'wide';
export type WidgetRows = 1 | 2 | 3 | 4;

export type WidgetLayout = {
  // schmal (unter 200), mittel (200 bis 279), breit (ab 280)
  w: WidgetWidthClass;
  // eine Zeile (unter 110), zwei (unter 220), drei (unter 320), sonst vier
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

/** Höhe der gezeichneten Fassungen im Board (dp), für das vertikale Zentrieren, wenn mehr Platz da ist. */
export const DESIGN_HEIGHT: Record<WidgetRows, number> = { 1: 80, 2: 176, 3: 272, 4: 368 };

/**
 * Grobe Breite eines Texts in dp. Die Widgets kennen die Schrift nicht, deshalb nur eine Schätzung, etwa für die
 * Breite einer Verlaufslinie neben Zahlen. Ziffern sind etwas schmaler als Buchstaben.
 */
export function estimateTextWidth(text: string, fontSize: number, bold = false) {
  const factor = bold ? 0.6 : 0.54;

  return Math.ceil(text.length * fontSize * factor);
}
