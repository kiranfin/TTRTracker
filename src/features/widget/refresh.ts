import { Platform } from 'react-native';

import { WIDGET_NAMES } from './names';

// Die Bibliothek gibt es nur auf Android, auf anderen Systemen fehlt ihr natives Modul. Deshalb erst bei Bedarf laden.
function loadLibrary(): typeof import('react-native-android-widget') | null {
  if (Platform.OS !== 'android') return null;

  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('react-native-android-widget');
}

/** Zeichnet alle Widgets auf dem Homescreen neu, aus dem gespeicherten Stand. Fehler bleiben stumm. */
export async function refreshWidgets() {
  const library = loadLibrary();

  if (!library) return;

  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { renderWidgetFor } = require('./render') as typeof import('./render');

  await Promise.all(
    WIDGET_NAMES.map((name) =>
      library
        .requestWidgetUpdate({ widgetName: name, renderWidget: (info) => renderWidgetFor(name, info) })
        .catch(() => undefined),
    ),
  );
}

/** Wie viele Widgets (aller Arten) liegen auf dem Homescreen? */
export async function countPlacedWidgets() {
  const library = loadLibrary();

  if (!library) return 0;

  const lists = await Promise.all(WIDGET_NAMES.map((name) => library.getWidgetInfo(name).catch(() => [])));

  return lists.reduce((sum, list) => sum + list.length, 0);
}

/** Die Widgets einer Art auf dem Homescreen (jedes mit seiner Nummer). Ohne Bibliothek oder bei einem Fehler leer. */
export async function listPlacedWidgets(name: string) {
  const library = loadLibrary();

  if (!library) return [];

  return library.getWidgetInfo(name).catch(() => []);
}
