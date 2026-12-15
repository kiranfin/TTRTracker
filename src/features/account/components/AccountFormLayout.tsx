import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/src/components/Screen';
import { ScreenHeader } from '@/src/components/ScreenHeader';
import { space } from '@/src/theme/spacing';
import { useTheme } from '@/src/theme/ThemeProvider';
import { displayText, typeStyles } from '@/src/theme/typography';

const TITLE_SIZE = 30;
const TITLE_LINE_HEIGHT = 34;

type AccountFormLayoutProps = {
  title: string;
  description?: string;
  children: ReactNode;
};

/** Shared frame of the account forms: back header, 30 px title, muted description and the fields below. */
export function AccountFormLayout({ title, description, children }: AccountFormLayoutProps) {
  const { colors } = useTheme();

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <ScreenHeader />

        <View style={styles.intro}>
          <Text accessibilityRole="header" style={[displayText(TITLE_SIZE, '700'), { lineHeight: TITLE_LINE_HEIGHT, color: colors.ink }]}>
            {title}
          </Text>
          {description ? <Text style={[typeStyles.body, { color: colors.inkMuted }]}>{description}</Text> : null}
        </View>

        {children}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: space[4],
    paddingTop: space[1],
    paddingBottom: space[6],
    gap: space[5],
  },
  intro: {
    gap: space[2],
  },
});
