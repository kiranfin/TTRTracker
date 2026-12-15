import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const MYTT_COOKIE_KEY = 'tttracker.mytt.cookie';
const ACCESSIBLE_MIGRATED_KEY = 'tttracker.mytt.cookieAfterFirstUnlock';

// The background check for notifications often runs while the device is locked. With the iOS default
// (WHEN_UNLOCKED) the cookie would not be readable then. On Android the option has no effect.
const COOKIE_OPTIONS: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK };

// The myTischtennis cookie stays on the device by default. It only goes to the server if the owner creates a
// grant.
export async function saveLocalMyttCookie(cookie: string) {
    await SecureStore.setItemAsync(MYTT_COOKIE_KEY, cookie, COOKIE_OPTIONS);
}

export async function getLocalMyttCookie() {
    return await SecureStore.getItemAsync(MYTT_COOKIE_KEY);
}

export async function clearLocalMyttCookie() {
    await SecureStore.deleteItemAsync(MYTT_COOKIE_KEY);
}

/** Stores an existing cookie once more with the option "after first unlock" (iOS only). */
export async function migrateMyttCookieAccessibility() {
    if (Platform.OS !== 'ios') return;

    try {
        if ((await AsyncStorage.getItem(ACCESSIBLE_MIGRATED_KEY)) === 'true') return;

        const cookie = await SecureStore.getItemAsync(MYTT_COOKIE_KEY);

        if (cookie) await SecureStore.setItemAsync(MYTT_COOKIE_KEY, cookie, COOKIE_OPTIONS);

        await AsyncStorage.setItem(ACCESSIBLE_MIGRATED_KEY, 'true');
    } catch {
        // Again at the next start.
    }
}
