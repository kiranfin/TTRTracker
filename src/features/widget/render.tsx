'use no memo';

import type { WidgetInfo, WidgetRepresentation } from 'react-native-android-widget';

import { loadWidgetEnv, type WidgetEnv } from './env';
import { NEXT_MATCH_WIDGET } from './names';
import { NextMatchWidget } from './NextMatchWidget';
import { TtrWidget } from './TtrWidget';

/**
 * Zeichnet das Widget `name` aus einem fertigen Umfeld. Reine Funktion: die Vorschau (Entwicklung) ruft sie mit
 * Beispieldaten auf, das Widget auf dem Homescreen mit dem gespeicherten Stand (renderWidgetFor).
 */
export function renderWidget(name: string, env: WidgetEnv, info: Pick<WidgetInfo, 'width' | 'height'>): WidgetRepresentation {
  if (name === NEXT_MATCH_WIDGET) {
    return {
      light: <NextMatchWidget env={env} dark={false} width={info.width} height={info.height} />,
      dark: <NextMatchWidget env={env} dark width={info.width} height={info.height} />,
    };
  }

  // Die Akzentfläche sieht hell und dunkel gleich aus
  return <TtrWidget env={env} width={info.width} height={info.height} />;
}

/** Zeichnet das Widget `name` aus dem gespeicherten Stand. Kein Abruf, nur Lesen. */
export async function renderWidgetFor(name: string, info: Pick<WidgetInfo, 'width' | 'height'>): Promise<WidgetRepresentation> {
  return renderWidget(name, await loadWidgetEnv(), info);
}
