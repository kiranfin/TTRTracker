import Constants from 'expo-constants';

/** Link scheme of the app ("tttracker", in the dev variant "tttracker-dev", see app.config.js). */
export function getAppScheme() {
  const scheme = Constants.expoConfig?.scheme;
  const first = Array.isArray(scheme) ? scheme[0] : scheme;

  return first || 'tttracker';
}
