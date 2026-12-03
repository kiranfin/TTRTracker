// Verlaufslinie als SVG Text für das Widget (SvgWidget). Ohne Bibliothek: ein Pfad und ein Punkt am Ende.

const PADDING = 4;

/**
 * Die Werte als Linie in einer Fläche von width mal height (dp). Mit weniger als zwei Werten null, dann zeigt das
 * Widget keine Linie.
 */
export function buildSparklineSvg(values: number[], width: number, height: number, color: string): string | null {
  const points = values.filter((value) => Number.isFinite(value));

  if (points.length < 2 || width <= PADDING * 2 || height <= PADDING * 2) return null;

  const min = Math.min(...points);
  const max = Math.max(...points);
  // Alle Werte gleich: eine waagerechte Linie in der Mitte
  const range = max - min || 1;
  const stepX = (width - PADDING * 2) / (points.length - 1);

  const coordinates = points.map((value, index) => {
    const x = PADDING + index * stepX;
    const y = max === min ? height / 2 : PADDING + (height - PADDING * 2) * (1 - (value - min) / range);

    return [Number(x.toFixed(1)), Number(y.toFixed(1))] as const;
  });

  const path = coordinates.map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x} ${y}`).join(' ');
  const [lastX, lastY] = coordinates[coordinates.length - 1];

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
    `<path d="${path}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<circle cx="${lastX}" cy="${lastY}" r="3.5" fill="${color}"/>` +
    `</svg>`
  );
}
