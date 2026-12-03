import { Redirect } from 'expo-router';
import { Platform } from 'react-native';

// Entwicklungsansicht der Homescreen Widgets, nur in Dev Builds auf Android erreichbar (Knopf im Debug Sheet).
export default function WidgetPreviewRoute() {
  if (!__DEV__ || Platform.OS !== 'android') return <Redirect href="/" />;

  // Erst hier laden: die Bibliothek der Widgets gibt es nur auf Android.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { PreviewScreen } = require('@/src/features/widget/preview/PreviewScreen') as typeof import('@/src/features/widget/preview/PreviewScreen');

  return <PreviewScreen />;
}
