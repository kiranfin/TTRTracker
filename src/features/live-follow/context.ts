import AsyncStorage from '@react-native-async-storage/async-storage';

import { normalizeHexColor } from '@/src/theme/colorUtils';
import { getAppScheme } from '@/src/utils/appScheme';
import { isSimId } from './simulator';
import type { Follow } from './storage';

// Gleicher Schlüssel wie im ThemeProvider. Im Hintergrund gibt es keine React Umgebung, also auch kein useTheme.
const STORAGE_ACCENT = 'tttracker.accent';

/** Akzentfarbe der App als "#rrggbb". */
export async function getStoredAccent() {
  try {
    return normalizeHexColor(await AsyncStorage.getItem(STORAGE_ACCENT));
  } catch {
    return normalizeHexColor(null);
  }
}

/** Link, den der Tipp auf die Benachrichtigung öffnet: die Spielseite mit den Routenparametern der Liste. */
export function buildFollowDeepLink(follow: Follow) {
  // Die Simulation hat keinen Spielbericht, der Tipp führt zu den Einstellungen (dort steht "Live testen").
  if (isSimId(follow.meetingId)) return `${getAppScheme()}://settings`;

  const query = Object.entries(follow.routeParams)
    .filter(([key, value]) => key !== 'meetingId' && value)
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join('&');

  return `${getAppScheme()}://match/${encodeURIComponent(follow.meetingId)}${query ? `?${query}` : ''}`;
}
