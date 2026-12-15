import { Redirect } from 'expo-router';
import { Platform } from 'react-native';

// Development view of the home screen widgets, only reachable in dev builds on Android (button in the debug sheet).
export default function WidgetPreviewRoute() {
  if (!__DEV__ || Platform.OS !== 'android') return <Redirect href="/" />;

  // Load only here: the widget library exists on Android only.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { PreviewScreen } = require('@/src/features/widget/preview/PreviewScreen') as typeof import('@/src/features/widget/preview/PreviewScreen');

  return <PreviewScreen />;
}
