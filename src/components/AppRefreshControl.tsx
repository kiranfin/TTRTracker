import { RefreshControl } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';

type AppRefreshControlProps = {
  refreshing: boolean;
  onRefresh: () => void;
};

// RefreshControl in der Primärfarbe, für ScrollView und FlatList.
export function AppRefreshControl({ refreshing, onRefresh }: AppRefreshControlProps) {
  const { colors } = useTheme();

  return <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />;
}
