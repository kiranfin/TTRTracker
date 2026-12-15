import { StyleSheet, Text, View } from 'react-native';

import { Badge } from '@/src/components/Badge';
import { Card } from '@/src/components/Card';
import type { AppLanguage } from '@/src/i18n';
import { useI18n } from '@/src/i18n/I18nProvider';
import { space } from '@/src/theme/spacing';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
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
  // The installed version gets a badge
  current?: boolean;
};

/** One version: title (with an "Installed" badge for the running one), release date and its changes. */
export function ReleaseCard({ release, current }: ReleaseCardProps) {
  const { colors } = useTheme();
  const { t, language } = useI18n();
  const date = getReleaseDate(release);
  const dateLabel = date ? formatReleaseDate(date, language) : t('changelog.upcoming');

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={[typeStyles.h3, { color: colors.ink }]}>
          {t('changelog.version', { version: release.version })}
        </Text>
        {current ? <Badge tone="pos">{t('changelog.installed')}</Badge> : null}
      </View>

      <Text style={[typeStyles.bodySm, { color: colors.inkMuted }]}>{dateLabel}</Text>

      <View style={styles.items}>
        <ChangeGroups items={release.items} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: space[4],
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[2],
  },
  items: {
    marginTop: space[3],
  },
});
