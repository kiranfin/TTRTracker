import { Platform } from 'react-native';

import { WIDGET_NAMES } from './names';

// The library only exists on Android, on other systems its native module is missing. So load it only when
// needed.
function loadLibrary(): typeof import('react-native-android-widget') | null {
  if (Platform.OS !== 'android') return null;

  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('react-native-android-widget');
}

/** Redraws all widgets on the home screen from the stored state. Errors stay silent. */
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

/** How many widgets (of all kinds) are on the home screen? */
export async function countPlacedWidgets() {
  const library = loadLibrary();

  if (!library) return 0;

  const lists = await Promise.all(WIDGET_NAMES.map((name) => library.getWidgetInfo(name).catch(() => [])));

  return lists.reduce((sum, list) => sum + list.length, 0);
}

/**
 * The widgets of one kind on the home screen (each with its number). Empty without the library or on an
 * error.
 */
export async function listPlacedWidgets(name: string) {
  const library = loadLibrary();

  if (!library) return [];

  return library.getWidgetInfo(name).catch(() => []);
}
