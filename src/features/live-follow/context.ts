import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

import { normalizeHexColor } from '@/src/theme/colorUtils';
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

function getScheme() {
  const scheme = Constants.expoConfig?.scheme;
  const first = Array.isArray(scheme) ? scheme[0] : scheme;

  // Die Dev Variante hat ein eigenes Schema (tttracker-dev, siehe app.config.js).
  return first || 'tttracker';
}

/** Link, den der Tipp auf die Benachrichtigung öffnet: die Spielseite mit den Routenparametern der Liste. */
export function buildFollowDeepLink(follow: Follow) {
  const query = Object.entries(follow.routeParams)
    .filter(([key, value]) => key !== 'meetingId' && value)
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join('&');

  return `${getScheme()}://match/${encodeURIComponent(follow.meetingId)}${query ? `?${query}` : ''}`;
}
