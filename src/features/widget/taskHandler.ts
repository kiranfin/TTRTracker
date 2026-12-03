import type { WidgetTaskHandlerProps } from 'react-native-android-widget';

import { syncBackgroundTask } from '@/src/features/notifications/backgroundTask';
import { refreshWidgetData } from './background';
import { countPlacedWidgets } from './refresh';
import { renderWidgetFor } from './render';
import { setWidgetPlaced } from './snapshot';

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
      if ((await countPlacedWidgets()) === 0) {
        await setWidgetPlaced(false);
        await syncBackgroundTask();
      }
      break;

    default:
      break;
  }
}
