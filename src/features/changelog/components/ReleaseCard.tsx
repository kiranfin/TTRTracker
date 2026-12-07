import { StyleSheet, Text, View } from 'react-native';

import type { AppLanguage } from '@/src/i18n';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typography } from '@/src/theme/typography';
import type { ChangelogRelease } from '../types';
import { getReleaseDate } from '../utils';
import { ChangeGroups } from './ChangeGroups';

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
};

export function ReleaseCard({ release, current }: ReleaseCardProps) {
  const { colors } = useTheme();
  const { t, language } = useI18n();
  const date = getReleaseDate(release);
  const dateLabel = date ? formatReleaseDate(date, language) : t('changelog.upcoming');

  return (
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.header}>
          <Text style={[typography.section, { color: colors.text }]}>{t('changelog.version', { version: release.version })}</Text>
          {current ? (
              <View style={[styles.currentPill, { backgroundColor: colors.primarySoft, borderColor: colors.primarySoftBorder }]}>
                <Text style={[typography.caption, { color: colors.primary }]}>{t('changelog.installed')}</Text>
              </View>
          ) : null}
          <Text style={[typography.meta, styles.date, { color: colors.mutedText }]}>{dateLabel}</Text>
        </View>

        <ChangeGroups items={release.items} />
      </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 12,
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
});
