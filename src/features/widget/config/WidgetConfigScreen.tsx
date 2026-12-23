import { useEffect } from 'react';
import { ScrollView } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { I18nProvider } from '@/src/i18n/I18nProvider';
import { ThemeProvider, useTheme } from '@/src/theme/ThemeProvider';
import { FAVORITES_WIDGET, SHORTCUTS_WIDGET, TABLE_WIDGET } from '../names';
import { FavoritesConfig } from './FavoritesConfig';
import { ShortcutsConfig } from './ShortcutsConfig';
import { TableConfig } from './TableConfig';
import type { Props } from './types';

// The settings of a widget, shown when adding it (table) or long pressed under "Settings".
// Runs in an activity of its own without expo-router, so the screen has its own providers.

function Content(props: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const name = props.widgetInfo.widgetName;

  // Other widgets have no settings: confirm at once
  useEffect(() => {
    if (name !== TABLE_WIDGET && name !== SHORTCUTS_WIDGET && name !== FAVORITES_WIDGET) props.setResult('ok');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name]);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.canvas }}
      contentContainerStyle={{ padding: 20, paddingTop: insets.top + 20, paddingBottom: insets.bottom + 20 }}
    >
      {name === TABLE_WIDGET ? (
        <TableConfig {...props} />
      ) : name === SHORTCUTS_WIDGET ? (
        <ShortcutsConfig {...props} />
      ) : name === FAVORITES_WIDGET ? (
        <FavoritesConfig {...props} />
      ) : null}
    </ScrollView>
  );
}

export function WidgetConfigScreen(props: Props) {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <I18nProvider>
          <Content {...props} />
        </I18nProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
