import { useState } from 'react';
import { Text, View } from 'react-native';

import { SegmentedTabs } from '@/src/components/SegmentedTabs';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typography } from '@/src/theme/typography';
import { LEGAL_CONTENT, type LegalPage } from '../content';

type LegalViewProps = {
  initialPage?: LegalPage;
};

// Umschalter und Text für Impressum, Datenschutz und Hinweise. Ohne eigenes Scrollen, das übernimmt der Aufrufer.
export function LegalView({ initialPage = 'imprint' }: LegalViewProps) {
  const { colors } = useTheme();
  const { t, language } = useI18n();
  const [page, setPage] = useState<LegalPage>(initialPage);
  const sections = LEGAL_CONTENT[language][page];

  return (
      <View style={{ gap: 16 }}>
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
            <View key={section.heading} style={{ gap: 6 }}>
              <Text style={[typography.section, { color: colors.text }]}>{section.heading}</Text>
              {section.paragraphs.map((paragraph) => (
                  <Text key={paragraph} style={[typography.body, { color: colors.mutedText }]}>
                    {paragraph}
                  </Text>
              ))}
            </View>
        ))}
      </View>
  );
}
