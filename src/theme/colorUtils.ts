// Color helpers shared by the theme, the widgets and the background tasks.
// This is the only place that parses hex colors or computes contrast.

const HEX_6 = /^#[0-9a-fA-F]{6}$/;
const HEX_3 = /^#[0-9a-fA-F]{3}$/;

const WHITE = '#ffffff';
const BLACK = '#000000';
// Dark text for light backgrounds.
const DARK_INK = '#111827';

/** Returns "#rrggbb" (lower case) for a 3 or 6 digit hex color, or null when the value is not one. */
export function parseHexColor(value?: string | null): string | null {
    const trimmed = value?.trim();

    if (!trimmed) return null;

    if (HEX_6.test(trimmed)) {
        return trimmed.toLowerCase();
    }

    if (HEX_3.test(trimmed)) {
        const [, r, g, b] = trimmed;

        return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
    }

    return null;
}

/** Like `parseHexColor`, but returns `fallback` for anything that is not a hex color. */
export function normalizeHexColor(value: string | null | undefined, fallback: string) {
    return parseHexColor(value) ?? fallback;
}

function hexToRgb(hex: string) {
    const normalized = (parseHexColor(hex) ?? BLACK).replace('#', '');

    return {
        r: parseInt(normalized.slice(0, 2), 16),
        g: parseInt(normalized.slice(2, 4), 16),
        b: parseInt(normalized.slice(4, 6), 16),
    };
}

function srgbToLinear(value: number) {
    const normalized = value / 255;

    return normalized <= 0.04045
        ? normalized / 12.92
        : Math.pow((normalized + 0.055) / 1.055, 2.4);
}

export function getRelativeLuminance(hex: string) {
    const { r, g, b } = hexToRgb(hex);

    const red = srgbToLinear(r);
    const green = srgbToLinear(g);
    const blue = srgbToLinear(b);

    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

export function getContrastRatio(colorA: string, colorB: string) {
    const luminanceA = getRelativeLuminance(colorA);
    const luminanceB = getRelativeLuminance(colorB);

    const lighter = Math.max(luminanceA, luminanceB);
    const darker = Math.min(luminanceA, luminanceB);

    return (lighter + 0.05) / (darker + 0.05);
}

/** White or dark text, whichever reads better on `backgroundColor`. */
export function getReadableTextColor(backgroundColor: string) {
    const whiteContrast = getContrastRatio(WHITE, backgroundColor);
    const darkContrast = getContrastRatio(DARK_INK, backgroundColor);

    return whiteContrast >= darkContrast ? WHITE : DARK_INK;
}

export function withAlpha(hex: string, alpha: number) {
    const { r, g, b } = hexToRgb(hex);

    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function toHexChannel(value: number) {
    return Math.min(255, Math.max(0, Math.round(value))).toString(16).padStart(2, '0');
}

/**
 * Mixes two colors in sRGB like CSS `color-mix(in srgb, a ratio, b)`: `ratio` (0 to 1) is the share of `a`,
 * the rest comes from `b`. The result is "#rrggbb". Widgets need this because they have no color-mix.
 */
export function mixColors(a: string, b: string, ratio: number) {
    const weight = Math.min(1, Math.max(0, ratio));
    const first = hexToRgb(a);
    const second = hexToRgb(b);

    return `#${toHexChannel(first.r * weight + second.r * (1 - weight))}${toHexChannel(
        first.g * weight + second.g * (1 - weight),
    )}${toHexChannel(first.b * weight + second.b * (1 - weight))}`;
}
