import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { ColorSchemeName, useColorScheme } from 'react-native';

import {
  clearCustomBackgroundImageUri,
  getCustomBackgroundImageUri,
  saveCustomBackgroundImageUri,
} from '../storage/backgroundImage';
import { DEFAULT_ACCENT, migrateLegacyAccent, normalizeAccent } from './accents';
import { createColors, type AppColors } from './colors';
import { getElevation } from './spacing';

export type { AppColors };

export type ThemeMode = 'light' | 'dark' | 'system';

// The saved accent: any "#rrggbb". A preset is saved as its light color, see accents.ts.
export type AccentColor = string;

type ThemeContextValue = {
  mode: ThemeMode;
  accent: AccentColor;
  isDark: boolean;
  colors: AppColors;
  elevation: ReturnType<typeof getElevation>;

  setMode: (mode: ThemeMode) => Promise<void>;
  setAccent: (accent: AccentColor) => Promise<void>;

  backgroundImageUri: string | null;
  setBackgroundImageUri: (uri: string) => Promise<void>;
  clearBackgroundImageUri: () => Promise<void>;
};

const STORAGE_THEME = 'tttracker.theme';
const STORAGE_ACCENT = 'tttracker.accent';
// Set once the saved accent went through migrateLegacyAccent, so a later custom pick is never remapped.
const STORAGE_ACCENT_MIGRATED = 'tttracker.accentMigrated.v2';

const ThemeContext = createContext<ThemeContextValue | null>(null);

function resolveIsDark(mode: ThemeMode, systemScheme: ColorSchemeName) {
  if (mode === 'system') return systemScheme === 'dark';
  return mode === 'dark';
}

/** Reads the saved accent. On the first run after the design update, old quick options become presets. */
async function loadAccent() {
  const [storedAccent, migrated] = await Promise.all([
    AsyncStorage.getItem(STORAGE_ACCENT),
    AsyncStorage.getItem(STORAGE_ACCENT_MIGRATED),
  ]);

  if (migrated) return normalizeAccent(storedAccent);

  const accent = normalizeAccent(migrateLegacyAccent(storedAccent));

  await AsyncStorage.multiSet([
    [STORAGE_ACCENT, accent],
    [STORAGE_ACCENT_MIGRATED, '1'],
  ]);

  return accent;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();

  const [mode, setModeState] = useState<ThemeMode>('system');
  const [accent, setAccentState] = useState<AccentColor>(DEFAULT_ACCENT);
  const [backgroundImageUri, setBackgroundImageUriState] = useState<string | null>(null);

  const isDark = resolveIsDark(mode, systemScheme);

  useEffect(() => {
    let active = true;

    async function loadTheme() {
      const [storedMode, loadedAccent, storedBackgroundImageUri] = await Promise.all([
        AsyncStorage.getItem(STORAGE_THEME),
        loadAccent(),
        getCustomBackgroundImageUri(),
      ]);

      if (!active) return;

      if (storedMode === 'light' || storedMode === 'dark' || storedMode === 'system') {
        setModeState(storedMode);
      }

      setAccentState(loadedAccent);
      setBackgroundImageUriState(storedBackgroundImageUri || null);
    }

    loadTheme().catch((error) => console.warn('Could not load the saved theme', error));

    return () => {
      active = false;
    };
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      accent,
      isDark,
      colors: createColors(isDark, accent),
      elevation: getElevation(isDark),

      async setMode(nextMode) {
        setModeState(nextMode);
        await AsyncStorage.setItem(STORAGE_THEME, nextMode);
      },

      async setAccent(nextAccent) {
        const normalizedAccent = normalizeAccent(nextAccent);

        setAccentState(normalizedAccent);
        await AsyncStorage.setItem(STORAGE_ACCENT, normalizedAccent);
      },

      backgroundImageUri,

      async setBackgroundImageUri(uri) {
        await saveCustomBackgroundImageUri(uri);
        setBackgroundImageUriState(uri);
      },

      async clearBackgroundImageUri() {
        await clearCustomBackgroundImageUri();
        setBackgroundImageUriState(null);
      },
    }),
    [accent, backgroundImageUri, isDark, mode],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }

  return context;
}
