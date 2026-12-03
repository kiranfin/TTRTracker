import { refreshWidgets } from './refresh';
import { isWidgetPlaced, writeWidgetSnapshot, type WidgetSnapshotChange } from './snapshot';

/**
 * Schreibt neue Werte für die Widgets und zeichnet sie neu, wenn sich etwas geändert hat und ein Widget liegt.
 * Fehler bleiben stumm: Widgets sind eine Zugabe und dürfen nie einen Ladevorgang der App stören.
 */
export async function publishWidgetData(change: WidgetSnapshotChange) {
  try {
    const changed = await writeWidgetSnapshot(change);

    if (changed && (await isWidgetPlaced())) await refreshWidgets();
  } catch {
    // absichtlich leer
  }
}
