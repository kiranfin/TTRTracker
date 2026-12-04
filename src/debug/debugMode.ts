import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

// Schalter für den Debug Bereich und die technischen Fehlertexte. In Dev Builds standardmäßig an, in Release
// Builds aus. Ein Release Nutzer schaltet ihn mit drei schnellen Taps auf die Version in den Einstellungen um.
// Ohne weitere App Imports, damit auch Code außerhalb von React ihn abfragen kann.

const STORAGE_KEY = 'tttracker.debugMode';

let enabled = __DEV__;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

/** Gespeicherten Wert laden, einmal beim Start. Ohne gespeicherten Wert bleibt der Standard. */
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
    // Ohne Speicher bleibt der Standard.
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
