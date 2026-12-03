'use no memo';

import { getContrastRatio, mixColors, withAlpha } from '@/src/theme/colorUtils';

// Farben, Abstände und Schriftgrößen der Widgets, aus dem gemeinsamen CSS des Design Canvas. Das CSS nutzt `color-mix`,
// das die Widgets nicht kennen: die Mischungen sind hier fest gerechnet (mixColors).

export const RADIUS = 24;
// Innenabstand: oben und unten 14, links und rechts 16. Bei einer Zeile 12 und 14.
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

// Hintergrund, Text, gedämpft und Linie der neutralen Fläche (Verein und Liga)
const NEUTRAL = {
  light: { background: '#ffffff', text: '#111827', muted: '#4b5563', line: '#e5e7eb', up: '#15803d', down: '#b91c1c', live: '#dc2626' },
  dark: { background: '#1b2130', text: '#f3f4f6', muted: '#aab3c2', line: '#323b4d', up: '#4ade80', down: '#f87171', live: '#f87171' },
} as const;

export type SurfaceKind = 'accent' | 'neutral';

export type Surface = {
  kind: SurfaceKind;
  background: string;
  text: string;
  muted: string;
  line: string;
  // Farbe der Überschrift (Label): gedämpft auf der Akzentfläche, Akzent auf der neutralen Fläche
  label: string;
  // Akzent als Text auf der Fläche (im Dunkelmodus aufgehellt)
  accentText: string;
  pillBg: string;
  pillText: string;
  buttonBg: string;
  buttonText: string;
  // Kacheln (Datum, Wappen) und die hervorgehobene eigene Zeile
  tileBg: string;
  tileText: string;
  rowBg: string;
  segWon: string;
  segLost: string;
  segOpen: string;
  // Leere Spur von Balken und Ring, senkrechter Strich und der Rand der Niederlage Punkte
  track: string;
  verticalRule: string;
  dotLost: string;
  up: string;
  down: string;
  live: string;
  // Punkt vor "Live"
  liveDot: string;
};

/**
 * Die Fläche eines Widgets. Die Akzentfläche zeigt Daten über den Nutzer (TTR, Kombi, Saison, Ziel), die neutrale
 * Verein und Liga (Nächstes Spiel, Tabelle, Favoriten, Schnellzugriff). `foreground` ist die lesbare Schrift auf dem
 * Akzent.
 */
export function getSurface(kind: SurfaceKind, dark: boolean, accent: string, foreground: string): Surface {
  if (kind === 'accent') {
    return {
      kind,
      background: accent,
      text: foreground,
      muted: mixColors(foreground, accent, 0.84),
      line: withAlpha(foreground, 0.24),
      label: mixColors(foreground, accent, 0.84),
      accentText: foreground,
      pillBg: withAlpha(foreground, 0.2),
      pillText: foreground,
      buttonBg: foreground,
      buttonText: accent,
      tileBg: withAlpha(foreground, 0.2),
      tileText: foreground,
      rowBg: withAlpha(foreground, 0.2),
      segWon: foreground,
      segLost: mixColors(foreground, accent, 0.42),
      segOpen: mixColors(foreground, accent, 0.16),
      track: mixColors(foreground, accent, 0.24),
      verticalRule: mixColors(foreground, accent, 0.26),
      dotLost: mixColors(foreground, accent, 0.55),
      up: foreground,
      down: foreground,
      live: foreground,
      liveDot: foreground,
    };
  }

  const base = NEUTRAL[dark ? 'dark' : 'light'];
  // Im Dunkelmodus den Akzent aufhellen (55 Prozent Akzent, Rest Weiß). Ist er auf der Fläche kaum lesbar (sehr hell
  // im Hellmodus), bleibt die normale Textfarbe.
  const candidate = dark ? mixColors(accent, '#ffffff', 0.55) : accent;
  const accentText = getContrastRatio(candidate, base.background) >= 3 ? candidate : base.text;

  return {
    kind,
    background: base.background,
    text: base.text,
    muted: base.muted,
    line: base.line,
    label: accentText,
    accentText,
    pillBg: withAlpha(accent, 0.14),
    pillText: accentText,
    buttonBg: accent,
    buttonText: foreground,
    tileBg: mixColors(accent, base.background, 0.14),
    tileText: accentText,
    rowBg: withAlpha(accent, 0.12),
    segWon: accent,
    segLost: mixColors(accent, base.background, 0.32),
    segOpen: base.line,
    track: base.line,
    verticalRule: base.line,
    dotLost: base.muted,
    up: base.up,
    down: base.down,
    live: base.live,
    liveDot: base.live,
  };
}
