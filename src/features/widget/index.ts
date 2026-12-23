import { refreshWidgets } from './refresh';
import { isWidgetPlaced, writeWidgetSnapshot, type WidgetSnapshotChange } from './snapshot';

/**
 * Writes new values for the widgets and redraws them if something changed and a widget is placed.
 * Errors stay silent: widgets are a bonus and must never disturb a load of the app.
 */
export async function publishWidgetData(change: WidgetSnapshotChange) {
  try {
    const changed = await writeWidgetSnapshot(change);

    if (changed && (await isWidgetPlaced())) await refreshWidgets();
  } catch {
    // absichtlich leer
  }
}
