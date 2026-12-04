import { AppRegistry, Platform } from 'react-native';

// Headless Task des Dienstes "Live verfolgen" (modules/live-follow). Android startet ihn ohne Oberfläche, deshalb
// steht die Anmeldung hier im Einstieg und nicht in einer Seite. Der Task wird erst geladen, wenn er läuft.
// eslint-disable-next-line @typescript-eslint/no-require-imports
AppRegistry.registerHeadlessTask('LiveFollowTask', () => require('./src/features/live-follow/task').runLiveFollowTask);

// Homescreen Widgets (react-native-android-widget): Android startet den Handler ohne Oberfläche. Die Bibliothek gibt
// es nur auf Android, andere Systeme laden sie gar nicht.
if (Platform.OS === 'android') {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { registerWidgetTaskHandler, registerWidgetConfigurationScreen } = require('react-native-android-widget');

  registerWidgetTaskHandler((props: unknown) => require('./src/features/widget/taskHandler').widgetTaskHandler(props));

  // Einstellungen der Widgets Tabelle (Mannschaft) und Schnellzugriff (Ziele), eigene Activity ohne expo-router.
  registerWidgetConfigurationScreen(require('./src/features/widget/config/WidgetConfigScreen').WidgetConfigScreen);

  // Das Widget zeichnet sich neu, wenn ein Spiel verfolgt oder nicht mehr verfolgt wird (Knopf, Live Stand).
  require('./src/features/widget/followSync').startWidgetFollowSync();
  /* eslint-enable @typescript-eslint/no-require-imports */
}

// Expo Router erst nach den App-weiten Registrierungen initialisieren.
import 'expo-router/entry';
