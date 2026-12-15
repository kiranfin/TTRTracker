import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { SegmentedTabs } from '@/src/components/SegmentedTabs';
import { useI18n } from '@/src/i18n/I18nProvider';
import { space } from '@/src/theme/spacing';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import { LEGAL_CONTENT, type LegalPage } from '../content';

type LegalViewProps = {
  initialPage?: LegalPage;
};

/** Switcher and text for imprint, privacy and notices. Does not scroll itself, the caller does. */
export function LegalView({ initialPage = 'imprint' }: LegalViewProps) {
  const { colors } = useTheme();
  const { t, language } = useI18n();
  const [page, setPage] = useState<LegalPage>(initialPage);
  const sections = LEGAL_CONTENT[language][page];

  return (
    <View style={styles.root}>
      <SegmentedTabs
        value={page}
        onChange={setPage}
        options={[
          { value: 'imprint', label: t('legal.imprint') },
          { value: 'privacy', label: t('legal.privacy') },
          { value: 'notice', label: t('legal.notice') },
        ]}
      />

      {sections.map((section) => (
        <View key={section.heading} style={styles.section}>
          <Text accessibilityRole="header" style={[typeStyles.h4, { color: colors.ink }]}>
            {section.heading}
          </Text>
          {section.paragraphs.map((paragraph) => (
            <Text key={paragraph} style={[typeStyles.body, { color: colors.inkMuted }]}>
              {paragraph}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: space[4],
  },
  section: {
    gap: space[1] + space.half,
  },
});
