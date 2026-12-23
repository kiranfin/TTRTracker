import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';

const STORAGE_KEY = 'tttracker.backgroundImageUri';

const BACKGROUND_DIR_NAME = 'background';
const BACKGROUND_FILE_NAME = 'custom-background.jpg';

function getBackgroundDirectory() {
    if (!FileSystem.documentDirectory) {
        return null;
    }

    return `${FileSystem.documentDirectory}${BACKGROUND_DIR_NAME}/`;
}

function getBackgroundFileUri() {
    const directory = getBackgroundDirectory();

    if (!directory) {
        return null;
    }

    return `${directory}${BACKGROUND_FILE_NAME}`;
}

async function ensureBackgroundDirectory() {
    const directory = getBackgroundDirectory();

    if (!directory) {
        return null;
    }

    const info = await FileSystem.getInfoAsync(directory);

    if (!info.exists) {
        await FileSystem.makeDirectoryAsync(directory, {
            intermediates: true,
        });
    }

    return directory;
}

async function safeDeleteFile(uri: string | null) {
    if (!uri) return;

    try {
        const info = await FileSystem.getInfoAsync(uri);

        if (info.exists) {
            await FileSystem.deleteAsync(uri, {
                idempotent: true,
            });
        }
    } catch {
        // Ignored on purpose:
        // If the old file cannot be deleted the app must not crash.
    }
}

function isFileUri(uri: string) {
    return uri.startsWith('file://');
}

export async function getCustomBackgroundImageUri() {
    try {
        const storedUri = await AsyncStorage.getItem(STORAGE_KEY);

        if (!storedUri) {
            return null;
        }

        // Remote, content and asset URIs cannot be checked reliably with FileSystem.
        // We return them so the app does not fall back to null unnecessarily.
        if (!isFileUri(storedUri)) {
            return storedUri;
        }

        try {
            const info = await FileSystem.getInfoAsync(storedUri);

            if (info.exists) {
                return storedUri;
            }

            await AsyncStorage.removeItem(STORAGE_KEY);
            return null;
        } catch {
            // If FileSystem is not cleanly available on the platform:
            // return the stored URI anyway instead of crashing.
            return storedUri;
        }
    } catch {
        return null;
    }
}

export async function saveCustomBackgroundImageUri(sourceUri: string) {
    const trimmedSourceUri = sourceUri.trim();

    if (!trimmedSourceUri) {
        throw new Error('Kein gültiges Hintergrundbild ausgewählt.');
    }

    const targetUri = getBackgroundFileUri();

    // Fallback: if app file storage is not available we only store the URI.
    // This prevents the error "app storage not available".
    if (!targetUri) {
        await AsyncStorage.setItem(STORAGE_KEY, trimmedSourceUri);
        return trimmedSourceUri;
    }

    try {
        await ensureBackgroundDirectory();

        // Remove the old file first so the copy on Android/iOS does not fail on an existing file.
        await safeDeleteFile(targetUri);

        await FileSystem.copyAsync({
            from: trimmedSourceUri,
            to: targetUri,
        });

        await AsyncStorage.setItem(STORAGE_KEY, targetUri);

        return targetUri;
    } catch {
        // Important:
        // No more crashing. If copying into app storage fails, we at least store the picker URI.
        await AsyncStorage.setItem(STORAGE_KEY, trimmedSourceUri);
        return trimmedSourceUri;
    }
}

export async function clearCustomBackgroundImageUri() {
    const storedUri = await AsyncStorage.getItem(STORAGE_KEY);
    const targetUri = getBackgroundFileUri();

    await Promise.all([
        AsyncStorage.removeItem(STORAGE_KEY),
        safeDeleteFile(targetUri),
        safeDeleteFile(storedUri),
    ]);
}