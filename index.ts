import 'expo-router/entry';
import { AppRegistry } from 'react-native';

// Headless Task des Dienstes "Live verfolgen" (modules/live-follow). Android startet ihn ohne Oberfläche, deshalb
// steht die Anmeldung hier im Einstieg und nicht in einer Seite. Der Task wird erst geladen, wenn er läuft.
// eslint-disable-next-line @typescript-eslint/no-require-imports
AppRegistry.registerHeadlessTask('LiveFollowTask', () => require('./src/features/live-follow/task').runLiveFollowTask);
