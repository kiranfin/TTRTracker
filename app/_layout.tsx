import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { Barlow_400Regular } from '@expo-google-fonts/barlow/400Regular';
import { Barlow_500Medium } from '@expo-google-fonts/barlow/500Medium';
import { Barlow_600SemiBold } from '@expo-google-fonts/barlow/600SemiBold';
import { Barlow_700Bold } from '@expo-google-fonts/barlow/700Bold';
import { BarlowSemiCondensed_500Medium } from '@expo-google-fonts/barlow-semi-condensed/500Medium';
import { BarlowSemiCondensed_600SemiBold } from '@expo-google-fonts/barlow-semi-condensed/600SemiBold';
import { BarlowSemiCondensed_700Bold } from '@expo-google-fonts/barlow-semi-condensed/700Bold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { AppDialogHost } from '../src/components/AppDialog';
import { loadDebugMode } from '../src/debug/debugMode';
import { ThemeProvider, useTheme } from '../src/theme/ThemeProvider';
import { AuthProvider } from '../src/auth/AuthProvider';
import { I18nProvider } from '../src/i18n/I18nProvider';
// Definiert den Hintergrundtask auf Modulebene, damit er auch beim Start durch das System bekannt ist.
import '../src/features/notifications/backgroundTask';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

function RootStack() {
    const { colors, isDark } = useTheme();

    return (
        <>
            <StatusBar
                style={isDark ? 'light' : 'dark'}
                backgroundColor={colors.background}
            />

            <Stack
                screenOptions={{
                    headerShown: false,
                    contentStyle: { backgroundColor: colors.background },
                }}
            />
        </>
    );
}

export default function RootLayout() {
    const [fontsLoaded, fontError] = useFonts({
        Barlow_400Regular,
        Barlow_500Medium,
        Barlow_600SemiBold,
        Barlow_700Bold,
        BarlowSemiCondensed_500Medium,
        BarlowSemiCondensed_600SemiBold,
        BarlowSemiCondensed_700Bold,
    });

    // If loading fails, the app keeps running with the system font.
    const ready = fontsLoaded || Boolean(fontError);

    // Gespeicherten Debug Modus laden, ohne den Start zu blockieren.
    useEffect(() => {
        loadDebugMode().catch(() => undefined);
    }, []);

    useEffect(() => {
        if (ready) {
            SplashScreen.hideAsync().catch(() => undefined);
        }
    }, [ready]);

    if (!ready) {
        return null;
    }

    return (
        <GestureHandlerRootView style={{ flex: 1 }}>
            <ThemeProvider>
                <I18nProvider>
                    <AuthProvider>
                        <RootStack />
                        <AppDialogHost />
                    </AuthProvider>
                </I18nProvider>
            </ThemeProvider>
        </GestureHandlerRootView>
    );
}
