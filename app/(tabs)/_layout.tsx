import { Stack } from 'expo-router';
import { View } from 'react-native';

import { AppTabBar } from '../../src/components/AppTabBar';
import { WhatsNewModal } from '../../src/features/changelog/components';
import { NotificationObserver } from '../../src/features/notifications/NotificationObserver';
import { OnboardingScreen } from '../../src/features/onboarding/components/OnboardingScreen';
import { useOnboardingGate } from '../../src/features/onboarding/useOnboarding';
import { useTheme } from '../../src/theme/ThemeProvider';

// Tabs and detail pages live in one stack so Back always leads to where the user came from and the push
// animation with the swipe gesture works. The bar is rendered by itself below it.
export default function TabsLayout() {
    const { colors } = useTheme();
    const onboarding = useOnboardingGate();

    // Check first whether the welcome page comes, so Home does not already load underneath.
    if (onboarding.state === 'checking') {
        return <View style={{ flex: 1, backgroundColor: colors.canvas }} />;
    }

    // The welcome page takes the place of the tabs. Afterwards the stack fades in like on a normal app start.
    if (onboarding.state === 'needed') {
        return <OnboardingScreen onFinished={onboarding.complete} />;
    }

    return (
        <View style={{ flex: 1 }}>
            <Stack
                screenOptions={{
                    headerShown: false,
                    contentStyle: { backgroundColor: colors.canvas },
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
