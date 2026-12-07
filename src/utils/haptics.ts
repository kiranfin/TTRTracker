import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

// Kurzes Feedback bei Aktionen. Auf Web passiert nichts, Fehler (z. B. Geräte ohne Motor) werden geschluckt.
function run(action: () => Promise<void>) {
  if (Platform.OS === 'web') return;

  action().catch(() => undefined);
}

// Auswahl wechseln: Tab, Segment, Filter
export function hapticSelection() {
  run(() => Haptics.selectionAsync());
}

// Etwas umschalten: Stern, Favorit, "Ich"
export function hapticLight() {
  run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
}

// Etwas ist gelungen: kopiert
export function hapticSuccess() {
  run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
}
