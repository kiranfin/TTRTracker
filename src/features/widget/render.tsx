'use no memo';

import type { WidgetInfo, WidgetRepresentation } from 'react-native-android-widget';

import { ComboWidget } from './ComboWidget';
import { loadWidgetEnv, type WidgetEnv } from './env';
import { FavoritesWidget } from './FavoritesWidget';
import { GoalWidget } from './GoalWidget';
import { COMBO_WIDGET, FAVORITES_WIDGET, GOAL_WIDGET, NEXT_MATCH_WIDGET, SEASON_WIDGET, SHORTCUTS_WIDGET, TABLE_WIDGET } from './names';
import { NextMatchWidget } from './NextMatchWidget';
import { SeasonWidget } from './SeasonWidget';
import { ShortcutsWidget } from './ShortcutsWidget';
import { TableWidget } from './TableWidget';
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

  if (name === TABLE_WIDGET) {
    return {
      light: <TableWidget env={env} dark={false} width={info.width} height={info.height} />,
      dark: <TableWidget env={env} dark width={info.width} height={info.height} />,
    };
  }

  if (name === FAVORITES_WIDGET) {
    return {
      light: <FavoritesWidget env={env} dark={false} width={info.width} height={info.height} />,
      dark: <FavoritesWidget env={env} dark width={info.width} height={info.height} />,
    };
  }

  if (name === SHORTCUTS_WIDGET) {
    return {
      light: <ShortcutsWidget env={env} dark={false} width={info.width} height={info.height} />,
      dark: <ShortcutsWidget env={env} dark width={info.width} height={info.height} />,
    };
  }

  // Die Akzentflächen sehen hell und dunkel gleich aus
  if (name === COMBO_WIDGET) return <ComboWidget env={env} width={info.width} height={info.height} />;
  if (name === SEASON_WIDGET) return <SeasonWidget env={env} width={info.width} height={info.height} />;
  if (name === GOAL_WIDGET) return <GoalWidget env={env} width={info.width} height={info.height} />;

  return <TtrWidget env={env} width={info.width} height={info.height} />;
}

/** Zeichnet das Widget `name` aus dem gespeicherten Stand. Kein Abruf, nur Lesen. */
export async function renderWidgetFor(
  name: string,
  info: Pick<WidgetInfo, 'width' | 'height' | 'widgetId'>,
): Promise<WidgetRepresentation> {
  return renderWidget(name, await loadWidgetEnv(info.widgetId, name), info);
}
