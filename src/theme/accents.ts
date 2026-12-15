import { normalizeHexColor, parseHexColor } from './colorUtils';
import type { TranslationKey } from '../i18n';

/** A tuned accent: one color per theme, picked so text on it keeps 4.5:1. */
export type AccentPreset = {
  id: string;
  labelKey: TranslationKey;
  light: string;
  dark: string;
};

export const ACCENT_PRESETS: readonly AccentPreset[] = [
  { id: 'tischblau', labelKey: 'settings.accentTableBlue', light: '#1a5cd6', dark: '#5b9bff' },
  { id: 'hallengruen', labelKey: 'settings.accentHallGreen', light: '#11753a', dark: '#4fd987' },
  { id: 'pink', labelKey: 'settings.accentPink', light: '#b8216b', dark: '#ff7ab8' },
  { id: 'violett', labelKey: 'settings.accentViolet', light: '#6d3fd1', dark: '#a98bff' },
  { id: 'petrol', labelKey: 'settings.accentTeal', light: '#0b6f7c', dark: '#4cc7d6' },
  { id: 'graphit', labelKey: 'settings.accentGraphite', light: '#3d4a5f', dark: '#a9b6cb' },
  { id: 'orange', labelKey: 'settings.accentOrange', light: '#c2410c', dark: '#ff8f5a' },
];

/** Quick picks for a custom accent in the accent sheet (the picker allows any color). */
export const CUSTOM_ACCENT_SWATCHES = [
  '#111827',
  '#f3f4f6',
  '#dc2626',
  '#e11d48',
  '#ea580c',
  '#d97706',
  '#facc15',
  '#65a30d',
  '#16a34a',
  '#059669',
  '#0d9488',
  '#0891b2',
  '#0284c7',
  '#2563eb',
  '#4f46e5',
  '#7c3aed',
] as const;

/** Table blue, the default accent. A preset's saved value is its light color. */
export const DEFAULT_ACCENT = ACCENT_PRESETS[0].light;

const PRESET_BY_ID = new Map(ACCENT_PRESETS.map((preset) => [preset.id, preset]));

function presetLight(id: string) {
  const preset = PRESET_BY_ID.get(id);

  if (!preset) throw new Error(`Unknown accent preset: ${id}`);

  return preset.light;
}

// Old saved values that become a preset. Only the exact values of the old quick options are listed:
// every other saved color is a deliberate custom pick and stays untouched. Words are the oldest storage format.
const LEGACY_ACCENTS: Record<string, string> = {
  default: presetLight('tischblau'),
  blue: presetLight('tischblau'),
  green: presetLight('hallengruen'),
  pink: presetLight('pink'),
  orange: presetLight('orange'),
  '#2563eb': presetLight('tischblau'),
  '#0f766e': presetLight('petrol'),
  '#7c3aed': presetLight('violett'),
  '#ea580c': presetLight('orange'),
  '#16a34a': presetLight('hallengruen'),
  '#db2777': presetLight('pink'),
};

/**
 * Maps an old saved accent (word or exact old preset value) to the matching new preset's light color.
 * Any other value is returned as it was given. Run once on load, see ThemeProvider.
 */
export function migrateLegacyAccent(value: string | null | undefined) {
  const trimmed = value?.trim();

  if (!trimmed) return DEFAULT_ACCENT;

  const key = parseHexColor(trimmed) ?? trimmed.toLowerCase();

  return LEGACY_ACCENTS[key] ?? trimmed;
}

/** A saved or picked accent as a valid "#rrggbb"; invalid input becomes the default accent. */
export function normalizeAccent(value: string | null | undefined) {
  return normalizeHexColor(value, DEFAULT_ACCENT);
}

/** The preset whose light color equals the (saved) accent, if any. */
export function findAccentPreset(accent: string) {
  const normalized = normalizeAccent(accent);

  return ACCENT_PRESETS.find((preset) => preset.light === normalized);
}
