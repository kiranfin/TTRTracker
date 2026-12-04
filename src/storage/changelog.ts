import AsyncStorage from '@react-native-async-storage/async-storage';

// Version, deren Neuigkeiten der Nutzer zuletzt gesehen hat.
const LAST_SEEN_VERSION_KEY = 'tttracker.changelog.lastSeenVersion';

export async function getLastSeenVersion() {
  return AsyncStorage.getItem(LAST_SEEN_VERSION_KEY);
}

export async function setLastSeenVersion(version: string) {
  if (!version) return;

  await AsyncStorage.setItem(LAST_SEEN_VERSION_KEY, version);
}
