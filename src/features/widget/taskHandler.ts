import type { WidgetTaskHandlerProps } from 'react-native-android-widget';

import { syncBackgroundTask } from '@/src/features/notifications/backgroundTask';
import { refreshWidgetData } from './background';
import { getFavoritesConfig, getTableConfig, removeWidgetConfig } from './config';
import { cleanUpFavoriteEntries } from './favorites';
import { countPlacedWidgets, listPlacedWidgets } from './refresh';
import { renderWidgetFor } from './render';
import { setWidgetPlaced } from './snapshot';
import { pruneTables } from './tables';
import { FAVORITES_WIDGET, TABLE_WIDGET } from './names';

/**
 * Handler of the widgets (registerWidgetTaskHandler in the entry point). Draws from the stored state and remembers whether a widget is placed so the background task keeps them current even without notifications.
 * The tap on a widget opens the app via OPEN_APP or OPEN_URI, the native part does that.
 */
export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  const { widgetInfo, widgetAction, renderWidget } = props;

  switch (widgetAction) {
    case 'WIDGET_ADDED':
      await setWidgetPlaced(true);
      await syncBackgroundTask();

      renderWidget(await renderWidgetFor(widgetInfo.widgetName, widgetInfo));

      // Freshly created and maybe still without values (app not opened since the start): reload right away.
      // The widgets redraw themselves on new values.
      await refreshWidgetData().catch(() => undefined);
      break;

    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED':
      renderWidget(await renderWidgetFor(widgetInfo.widgetName, widgetInfo));
      break;

    case 'WIDGET_DELETED':
      // Its settings go with it, and so do tables and values no widget shows anymore
      await removeWidgetConfig(widgetInfo.widgetId);
      await cleanUpTables().catch(() => undefined);
      await cleanUpFavorites(widgetInfo.widgetId).catch(() => undefined);

      if ((await countPlacedWidgets()) === 0) {
        await setWidgetPlaced(false);
        await syncBackgroundTask();
      }
      break;

    default:
      break;
  }
}

/** Keeps only the tables of the teams a table widget still shows. */
async function cleanUpTables() {
  const widgets = await listPlacedWidgets(TABLE_WIDGET);
  const teams = await Promise.all(widgets.map((widget) => getTableConfig(widget.widgetId)));

  await pruneTables(teams.flatMap((team) => (team ? [team.teamId] : [])));
}

/**
 * Keeps only the values of the players a favorites widget still shows (without a favorites widget none at
 * all).
 */
async function cleanUpFavorites(deletedWidgetId: number) {
  // The just removed widget no longer counts, even if the list still knows it (its choice is already gone and
  // would read as "all")
  const widgets = (await listPlacedWidgets(FAVORITES_WIDGET)).filter((widget) => widget.widgetId !== deletedWidgetId);
  const selections = await Promise.all(widgets.map((widget) => getFavoritesConfig(widget.widgetId)));

  await cleanUpFavoriteEntries(selections);
}
