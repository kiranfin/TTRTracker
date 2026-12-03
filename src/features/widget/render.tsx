'use no memo';

import type { WidgetInfo, WidgetRepresentation } from 'react-native-android-widget';

import { loadWidgetEnv } from './env';
import { NEXT_MATCH_WIDGET } from './names';
import { NextMatchWidget } from './NextMatchWidget';
import { TtrWidget } from './TtrWidget';

/** Zeichnet das Widget `name` aus dem gespeicherten Stand. Kein Abruf, nur Lesen. */
export async function renderWidgetFor(name: string, info: Pick<WidgetInfo, 'width' | 'height'>): Promise<WidgetRepresentation> {
  const env = await loadWidgetEnv();

  if (name === NEXT_MATCH_WIDGET) {
    return {
      light: <NextMatchWidget env={env} dark={false} height={info.height} />,
      dark: <NextMatchWidget env={env} dark height={info.height} />,
    };
  }

  return <TtrWidget env={env} width={info.width} height={info.height} />;
}
