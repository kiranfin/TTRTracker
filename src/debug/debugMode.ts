import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

// Switch for the debug area and the technical error texts. On by default in dev builds, off in release builds. A release user switches it with three quick taps on the version in the settings.
// Without further app imports so code outside React can also query it.

const STORAGE_KEY = 'tttracker.debugMode';

let enabled = __DEV__;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

/** Load the stored value, once at the start. Without a stored value the default stays. */
export async function loadDebugMode() {
  try {
    const stored = await AsyncStorage.getItem(STORAGE_KEY);

    if (stored === '1' || stored === '0') {
      const next = stored === '1';

      if (next !== enabled) {
        enabled = next;
        notify();
      }
    }
  } catch {
    // Without storage the default stays.
  }
}

export function isDebugMode() {
  return enabled;
}

export function setDebugMode(value: boolean) {
  enabled = value;
  notify();
  AsyncStorage.setItem(STORAGE_KEY, value ? '1' : '0').catch(() => undefined);
}

export function subscribeDebugMode(listener: () => void) {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

export function useDebugMode() {
  return useSyncExternalStore(subscribeDebugMode, isDebugMode, isDebugMode);
}
