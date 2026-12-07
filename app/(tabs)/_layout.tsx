import { Stack } from 'expo-router';
import { View } from 'react-native';

import { AppTabBar } from '../../src/components/AppTabBar';
import { WhatsNewModal } from '../../src/features/changelog/components';
import { NotificationObserver } from '../../src/features/notifications/NotificationObserver';
import { OnboardingScreen } from '../../src/features/onboarding/components/OnboardingScreen';
import { useOnboardingGate } from '../../src/features/onboarding/useOnboarding';
import { useTheme } from '../../src/theme/ThemeProvider';

// Tabs und Detailseiten liegen in einem Stack, damit Zurück immer zur Herkunft führt und die Push
// Animation samt Wischgeste funktioniert. Die Leiste wird darunter selbst gerendert.
export default function TabsLayout() {
    const { colors } = useTheme();
    const onboarding = useOnboardingGate();

    // Erst prüfen, ob die Willkommensseite kommt, damit Home nicht schon darunter lädt.
    if (onboarding.state === 'checking') {
        return <View style={{ flex: 1, backgroundColor: colors.background }} />;
    }

    // Die Willkommensseite steht an der Stelle der Tabs. Danach wird der Stack eingeblendet wie bei einem
    // normalen App Start.
    if (onboarding.state === 'needed') {
        return <OnboardingScreen onFinished={onboarding.complete} />;
    }

    return (
        <View style={{ flex: 1 }}>
            <Stack
                screenOptions={{
                    headerShown: false,
                    contentStyle: { backgroundColor: colors.background },
                }}
            >
                <Stack.Screen name="index" options={{ animation: 'none' }} />
                <Stack.Screen name="search" options={{ animation: 'none' }} />
                <Stack.Screen name="leagues" options={{ animation: 'none' }} />
                <Stack.Screen name="favorites" options={{ animation: 'none' }} />
            </Stack>
            <AppTabBar />
            <NotificationObserver />
            <WhatsNewModal />
        </View>
    );
}
