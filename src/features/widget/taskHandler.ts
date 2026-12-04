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
 * Handler der Widgets (registerWidgetTaskHandler im Einstieg). Zeichnet aus dem gespeicherten Stand und merkt sich,
 * ob ein Widget liegt, damit der Hintergrundtask sie auch ohne Benachrichtigungen aktuell hält.
 * Der Tipp auf ein Widget öffnet die App über OPEN_APP bzw. OPEN_URI, das macht der native Teil.
 */
export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  const { widgetInfo, widgetAction, renderWidget } = props;

  switch (widgetAction) {
    case 'WIDGET_ADDED':
      await setWidgetPlaced(true);
      await syncBackgroundTask();

      renderWidget(await renderWidgetFor(widgetInfo.widgetName, widgetInfo));

      // Frisch angelegt und vielleicht noch ohne Werte (App seit dem Start nicht geöffnet): gleich nachladen.
      // Neue Werte zeichnen die Widgets selbst neu.
      await refreshWidgetData().catch(() => undefined);
      break;

    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED':
      renderWidget(await renderWidgetFor(widgetInfo.widgetName, widgetInfo));
      break;

    case 'WIDGET_DELETED':
      // Seine Einstellungen gehen mit, und Tabellen und Werte, die kein Widget mehr zeigt, auch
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

/** Behält nur die Tabellen der Mannschaften, die ein Tabellen-Widget noch zeigt. */
async function cleanUpTables() {
  const widgets = await listPlacedWidgets(TABLE_WIDGET);
  const teams = await Promise.all(widgets.map((widget) => getTableConfig(widget.widgetId)));

  await pruneTables(teams.flatMap((team) => (team ? [team.teamId] : [])));
}

/** Behält nur die Werte der Spieler, die ein Favoriten Widget noch zeigt (ohne Favoriten Widget gar keine). */
async function cleanUpFavorites(deletedWidgetId: number) {
  // Das gerade entfernte Widget zählt nicht mehr, auch wenn die Liste es noch kennt (seine Auswahl ist schon weg und läse sich als "alle")
  const widgets = (await listPlacedWidgets(FAVORITES_WIDGET)).filter((widget) => widget.widgetId !== deletedWidgetId);
  const selections = await Promise.all(widgets.map((widget) => getFavoritesConfig(widget.widgetId)));

  await cleanUpFavoriteEntries(selections);
}
