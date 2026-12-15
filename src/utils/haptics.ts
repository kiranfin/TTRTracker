import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

// Short feedback for actions. Nothing happens on web, errors (e.g. devices without a motor) are swallowed.
function run(action: () => Promise<void>) {
  if (Platform.OS === 'web') return;

  action().catch(() => undefined);
}

// Change a selection: tab, segment, filter
export function hapticSelection() {
  run(() => Haptics.selectionAsync());
}

// Toggle something: star, favorite, "me"
export function hapticLight() {
  run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
}

// Something worked: copied
export function hapticSuccess() {
  run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
}
