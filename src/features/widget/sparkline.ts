// Verlaufslinie als SVG Text für das Widget (SvgWidget). Ohne Bibliothek: ein Pfad, wie im Design ohne Punkt am Ende.

const PADDING = 4;
// Über die ganze Breite: nur die halbe Strichstärke Rand, damit die Linie nicht abgeschnitten wird
const FULL_WIDTH_PADDING_X = 1.5;

type SparklineOptions = {
  // Die Linie läuft von Rand zu Rand (sonst mit etwas Rand links und rechts)
  fullWidth?: boolean;
};

/**
 * Die Werte als Linie in einer Fläche von width mal height (dp). Mit weniger als zwei Werten null, dann zeigt das
 * Widget keine Linie.
 */
export function buildSparklineSvg(
  values: number[],
  width: number,
  height: number,
  color: string,
  options: SparklineOptions = {},
): string | null {
  const points = values.filter((value) => Number.isFinite(value));
  const paddingX = options.fullWidth ? FULL_WIDTH_PADDING_X : PADDING;

  if (points.length < 2 || width <= paddingX * 2 || height <= PADDING * 2) return null;

  const min = Math.min(...points);
  const max = Math.max(...points);
  // Alle Werte gleich: eine waagerechte Linie in der Mitte
  const range = max - min || 1;
  const stepX = (width - paddingX * 2) / (points.length - 1);

  const coordinates = points.map((value, index) => {
    const x = paddingX + index * stepX;
    const y = max === min ? height / 2 : PADDING + (height - PADDING * 2) * (1 - (value - min) / range);

    return [Number(x.toFixed(1)), Number(y.toFixed(1))] as const;
  });

  const path = coordinates.map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x} ${y}`).join(' ');

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
    `<path d="${path}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>` +
    `</svg>`
  );
}
