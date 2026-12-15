import type { ComponentProps } from 'react';
import { RefreshControl } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';

type AppRefreshControlProps = ComponentProps<typeof RefreshControl>;

// RefreshControl in the accent color, for ScrollView and FlatList.
// All props must be passed through: on Android the ScrollView clones the refreshControl element and gives it
// itself as children and the layout as style. Without passing them on, the screen stays empty.
export function AppRefreshControl(props: AppRefreshControlProps) {
  const { colors } = useTheme();

  return <RefreshControl tintColor={colors.accent} colors={[colors.accent]} {...props} />;
}
