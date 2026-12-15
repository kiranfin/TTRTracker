import AsyncStorage from '@react-native-async-storage/async-storage';

import { normalizeAccent } from '@/src/theme/accents';
import { getAppScheme } from '@/src/utils/appScheme';
import { isSimId } from './simulator';
import type { Follow } from './storage';

// Same key as in the ThemeProvider. In the background there is no React environment, so no useTheme either.
const STORAGE_ACCENT = 'tttracker.accent';

/** Accent color of the app as "#rrggbb". */
export async function getStoredAccent() {
  try {
    return normalizeAccent(await AsyncStorage.getItem(STORAGE_ACCENT));
  } catch {
    return normalizeAccent(null);
  }
}

/** Link that the tap on the notification opens: the match page with the route parameters of the list. */
export function buildFollowDeepLink(follow: Follow) {
  // The simulation has no match report, the tap leads to the settings (where "Test live" is).
  if (isSimId(follow.meetingId)) return `${getAppScheme()}://settings`;

  const query = Object.entries(follow.routeParams)
    .filter(([key, value]) => key !== 'meetingId' && value)
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join('&');

  return `${getAppScheme()}://match/${encodeURIComponent(follow.meetingId)}${query ? `?${query}` : ''}`;
}
