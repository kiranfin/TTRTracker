import Constants from 'expo-constants';

/** Link Schema der App ("tttracker", in der Dev Variante "tttracker-dev", siehe app.config.js). */
export function getAppScheme() {
  const scheme = Constants.expoConfig?.scheme;
  const first = Array.isArray(scheme) ? scheme[0] : scheme;

  return first || 'tttracker';
}
