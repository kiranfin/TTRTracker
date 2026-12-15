// History line as SVG text for the widget (SvgWidget). Without a library: a path, like in the design without
// a dot at the end.

const PADDING = 4;
// Across the whole width: only half the stroke width of margin so the line is not cut off
const FULL_WIDTH_PADDING_X = 1.5;

type SparklineOptions = {
  // The line runs from edge to edge (otherwise with some margin left and right)
  fullWidth?: boolean;
};

/**
 * The values as a line in an area of width times height (dp). With fewer than two values null, then the
 * widget shows no line.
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
  // All values equal: a horizontal line in the middle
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
