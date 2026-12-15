import { StyleSheet, Text, View } from 'react-native';

import { useI18n } from '../i18n/I18nProvider';
import { radius, space } from '../theme/spacing';
import { useTheme } from '../theme/ThemeProvider';
import { typeStyles } from '../theme/typography';
import { getDayMonthParts } from '../utils/dates';

const BLOCK_WIDTH = 48;

/** Day in large figures, month small above it. Left slot of match and history rows. */
export function DateBlock({ date, today }: { date?: string; today?: boolean }) {
  const { colors } = useTheme();
  const { language } = useI18n();
  const parts = getDayMonthParts(date, language);

  // One step below the row title (team or event), so the date supports it instead of competing with it
  const monthColor = today ? colors.accentInk : colors.inkSubtle;
  const dayColor = today ? colors.accentInk : colors.inkMuted;

  return (
    <View style={[styles.block, { backgroundColor: today ? colors.accentSoft : colors.surfaceSunken }]}>
      <Text style={[typeStyles.overline, { color: monthColor }]}>{parts?.month ?? ''}</Text>
      <Text style={[typeStyles.numMd, { color: dayColor }]}>{parts?.day ?? '–'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    width: BLOCK_WIDTH,
    alignItems: 'center',
    paddingVertical: space[1] + 2,
    borderRadius: radius.sm,
  },
});
