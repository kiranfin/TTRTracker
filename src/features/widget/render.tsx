'use no memo';

import type { ReactElement } from 'react';
import type { WidgetInfo, WidgetRepresentation } from 'react-native-android-widget';

import { ComboWidget } from './ComboWidget';
import { loadWidgetEnv, type WidgetEnv } from './env';
import { FavoritesWidget } from './FavoritesWidget';
import { GoalWidget } from './GoalWidget';
import { COMBO_WIDGET, FAVORITES_WIDGET, GOAL_WIDGET, NEXT_MATCH_WIDGET, SEASON_WIDGET, SHORTCUTS_WIDGET, TABLE_WIDGET, TTR_WIDGET } from './names';
import { NextMatchWidget } from './NextMatchWidget';
import { SeasonWidget } from './SeasonWidget';
import { ShortcutsWidget } from './ShortcutsWidget';
import { TableWidget } from './TableWidget';
import { TtrWidget } from './TtrWidget';

type WidgetComponentProps = { env: WidgetEnv; dark: boolean; width: number; height: number };

const COMPONENTS: Record<string, (props: WidgetComponentProps) => ReactElement> = {
  [NEXT_MATCH_WIDGET]: NextMatchWidget,
  [TABLE_WIDGET]: TableWidget,
  [FAVORITES_WIDGET]: FavoritesWidget,
  [SHORTCUTS_WIDGET]: ShortcutsWidget,
  [COMBO_WIDGET]: ComboWidget,
  [SEASON_WIDGET]: SeasonWidget,
  [GOAL_WIDGET]: GoalWidget,
  [TTR_WIDGET]: TtrWidget,
};

/**
 * Draws the widget `name` from a ready environment, in a light and a dark version. Pure function: the preview
 * (development) calls it with sample data, the widget on the home screen with the saved state (renderWidgetFor).
 * An unknown name draws the TTR widget.
 */
export function renderWidget(name: string, env: WidgetEnv, info: Pick<WidgetInfo, 'width' | 'height'>): WidgetRepresentation {
  const Component = COMPONENTS[name] ?? TtrWidget;

  return {
    light: <Component env={env} dark={false} width={info.width} height={info.height} />,
    dark: <Component env={env} dark width={info.width} height={info.height} />,
  };
}

/** Draws the widget `name` from the saved state. No fetching, only reading. */
export async function renderWidgetFor(
  name: string,
  info: Pick<WidgetInfo, 'width' | 'height' | 'widgetId'>,
): Promise<WidgetRepresentation> {
  return renderWidget(name, await loadWidgetEnv(info.widgetId, name), info);
}
