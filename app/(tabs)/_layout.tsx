import { Stack } from 'expo-router';
import { View } from 'react-native';

import { AppTabBar } from '../../src/components/AppTabBar';
import { useTheme } from '../../src/theme/ThemeProvider';

// Tabs und Detailseiten liegen in einem Stack, damit Zurück immer zur Herkunft führt und die Push
// Animation samt Wischgeste funktioniert. Die Leiste wird darunter selbst gerendert.
export default function TabsLayout() {
    const { colors } = useTheme();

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
        </View>
    );
}
