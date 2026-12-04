import AsyncStorage from '@react-native-async-storage/async-storage';

const ME_PLAYER_NUID_KEY = 'tttracker.mePlayerNuid';

export function normalizeMePlayerNuid(value: unknown) {
    return typeof value === 'string' ? value.trim() : '';
}

export async function getMePlayerNuid() {
    const stored = await AsyncStorage.getItem(ME_PLAYER_NUID_KEY);
    const normalized = normalizeMePlayerNuid(stored);

    return normalized.length > 0 ? normalized : null;
}

export async function setMePlayerNuid(nuid: string) {
    const normalized = normalizeMePlayerNuid(nuid);

    if (!normalized) {
        throw new Error('Bitte gib eine gültige NUID ein.');
    }

    await AsyncStorage.setItem(ME_PLAYER_NUID_KEY, normalized);
    return normalized;
}

export async function clearMePlayerNuid() {
    await AsyncStorage.removeItem(ME_PLAYER_NUID_KEY);
    await AsyncStorage.removeItem('tttracker.mePlayerName');
}

const ME_PLAYER_NAME_KEY = 'tttracker.mePlayerName';

// Anzeigename zum gespeicherten Profil, damit Einstellungen und Start ohne Request den Namen zeigen.
export async function getMePlayerName() {
    const stored = await AsyncStorage.getItem(ME_PLAYER_NAME_KEY);
    return stored && stored.trim() ? stored.trim() : null;
}

export async function setMePlayerName(name?: string | null) {
    const trimmed = name?.trim();

    if (trimmed) {
        await AsyncStorage.setItem(ME_PLAYER_NAME_KEY, trimmed);
    } else {
        await AsyncStorage.removeItem(ME_PLAYER_NAME_KEY);
    }
}

const ME_BIRTH_YEAR_KEY = 'tttracker.mePlayerBirthYear';

export const BIRTH_YEAR_MIN = 1920;

/** Eingabe als Jahrgang, null wenn sie keine Jahreszahl zwischen 1920 und dem aktuellen Jahr ist. */
export function parseBirthYear(input: string | number | null | undefined) {
    const value = Number(String(input ?? '').trim());

    return Number.isInteger(value) && value >= BIRTH_YEAR_MIN && value <= new Date().getFullYear() ? value : null;
}

// Jahrgang für den Änderungsfaktor im TTR Rechner (Jugend Zuschlag). Bleibt nur auf dem Gerät.
export async function getMeBirthYear() {
    try {
        return parseBirthYear(await AsyncStorage.getItem(ME_BIRTH_YEAR_KEY));
    } catch {
        return null;
    }
}

export async function setMeBirthYear(year: number | null) {
    if (year === null) {
        await AsyncStorage.removeItem(ME_BIRTH_YEAR_KEY);
    } else {
        await AsyncStorage.setItem(ME_BIRTH_YEAR_KEY, String(year));
    }
}
