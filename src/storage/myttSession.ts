import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const MYTT_COOKIE_KEY = 'tttracker.mytt.cookie';
const ACCESSIBLE_MIGRATED_KEY = 'tttracker.mytt.cookieAfterFirstUnlock';

// Der Hintergrundcheck für Benachrichtigungen läuft oft bei gesperrtem Gerät. Mit dem iOS Standard
// (WHEN_UNLOCKED) wäre der Cookie dann nicht lesbar. Auf Android hat die Option keine Wirkung.
const COOKIE_OPTIONS: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK };

// Der myTischtennis Cookie bleibt standardmäßig auf dem Gerät. Auf den Server kommt er nur, wenn der
// Besitzer eine Freigabe anlegt.
export async function saveLocalMyttCookie(cookie: string) {
    await SecureStore.setItemAsync(MYTT_COOKIE_KEY, cookie, COOKIE_OPTIONS);
}

export async function getLocalMyttCookie() {
    return await SecureStore.getItemAsync(MYTT_COOKIE_KEY);
}

export async function clearLocalMyttCookie() {
    await SecureStore.deleteItemAsync(MYTT_COOKIE_KEY);
}

/** Speichert einen schon vorhandenen Cookie einmal neu mit der Option "nach dem ersten Entsperren" (nur iOS). */
export async function migrateMyttCookieAccessibility() {
    if (Platform.OS !== 'ios') return;

    try {
        if ((await AsyncStorage.getItem(ACCESSIBLE_MIGRATED_KEY)) === 'true') return;

        const cookie = await SecureStore.getItemAsync(MYTT_COOKIE_KEY);

        if (cookie) await SecureStore.setItemAsync(MYTT_COOKIE_KEY, cookie, COOKIE_OPTIONS);

        await AsyncStorage.setItem(ACCESSIBLE_MIGRATED_KEY, 'true');
    } catch {
        // Beim nächsten Start noch einmal.
    }
}
