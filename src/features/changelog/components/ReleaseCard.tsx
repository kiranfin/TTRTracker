import { StyleSheet, Text, View } from 'react-native';

import type { AppLanguage } from '@/src/i18n';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typography } from '@/src/theme/typography';
import type { ChangelogItemType, ChangelogRelease } from '../types';

const TYPE_LABEL_KEYS = {
  new: 'changelog.typeNew',
  improved: 'changelog.typeImproved',
  fixed: 'changelog.typeFixed',
  design: 'changelog.typeDesign',
} as const satisfies Record<ChangelogItemType, string>;

function formatReleaseDate(date: string, language: AppLanguage) {
  const parsed = new Date(`${date}T12:00:00`);

  if (Number.isNaN(parsed.getTime())) return date;

  return parsed.toLocaleDateString(language === 'de' ? 'de-DE' : 'en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

type ReleaseCardProps = {
  release: ChangelogRelease;
  current?: boolean;
  // Im "Was ist neu" Fenster ohne Rahmen, dort sitzt die Karte schon auf einer Fläche.
  plain?: boolean;
};

export function ReleaseCard({ release, current, plain }: ReleaseCardProps) {
  const { colors } = useTheme();
  const { t, language } = useI18n();
  const dateLabel = release.date ? formatReleaseDate(release.date, language) : t('changelog.upcoming');

  return (
      <View style={[styles.card, !plain && { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 }, plain && styles.plain]}>
        <View style={styles.header}>
          <Text style={[typography.section, { color: colors.text }]}>{t('changelog.version', { version: release.version })}</Text>
          {current ? (
              <View style={[styles.currentPill, { backgroundColor: colors.primarySoft, borderColor: colors.primarySoftBorder }]}>
                <Text style={[typography.caption, { color: colors.primary }]}>{t('changelog.installed')}</Text>
              </View>
          ) : null}
          <Text style={[typography.meta, styles.date, { color: colors.mutedText }]}>{dateLabel}</Text>
        </View>

        <View style={styles.items}>
          {release.items.map((item, index) => {
            const isNew = item.type === 'new';

            return (
                <View key={`${release.version}-${index}`} style={styles.item}>
                  <View
                      style={[
                        styles.tag,
                        { backgroundColor: isNew ? colors.primarySoft : colors.soft },
                      ]}
                  >
                    <Text style={[typography.caption, { color: isNew ? colors.primary : colors.mutedText }]}>
                      {t(TYPE_LABEL_KEYS[item.type])}
                    </Text>
                  </View>
                  <Text style={[typography.body, styles.itemText, { color: colors.text }]}>
                    {language === 'de' ? item.de : item.en}
                  </Text>
                </View>
            );
          })}
        </View>
      </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    padding: 16,
    gap: 12,
  },
  plain: {
    padding: 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  currentPill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  date: {
    marginLeft: 'auto',
  },
  items: {
    gap: 10,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  tag: {
    width: 86,
    alignItems: 'center',
    borderRadius: 8,
    paddingVertical: 3,
    marginTop: 1,
  },
  itemText: {
    flex: 1,
  },
});
