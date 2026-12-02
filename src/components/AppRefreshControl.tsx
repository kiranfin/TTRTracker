import type { ComponentProps } from 'react';
import { RefreshControl } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';

type AppRefreshControlProps = ComponentProps<typeof RefreshControl>;

// RefreshControl in der Primärfarbe, für ScrollView und FlatList.
// Alle Props müssen durchgereicht werden: Auf Android klont die ScrollView das refreshControl Element und gibt
// ihm sich selbst als children und das Layout als style mit. Ohne Durchreichen bleibt der Bildschirm leer.
export function AppRefreshControl(props: AppRefreshControlProps) {
  const { colors } = useTheme();

  return <RefreshControl tintColor={colors.primary} colors={[colors.primary]} {...props} />;
}
