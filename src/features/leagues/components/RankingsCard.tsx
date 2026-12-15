import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { Avatar } from '@/src/components/Avatar';
import { Card } from '@/src/components/Card';
import { ListRow } from '@/src/components/ListRow';
import { SectionHeader } from '@/src/components/SectionHeader';
import { formatRank } from '@/src/features/rankings/utils';
import type { MyRanks } from '@/src/features/rankings/types';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import { styles } from '../styles';

type RankingsCardProps = {
  ranks: MyRanks | null;
};

/**
 * "Rankings" section at the top of the leagues tab: a row that leads to the Andro ranking. With an own player the
 * places sit below it, otherwise only the title and the arrow show.
 */
export function RankingsCard({ ranks }: RankingsCardProps) {
  const { colors } = useTheme();
  const { t, language } = useI18n();

  const genderLabel = ranks?.gender === 'w' ? t('leagues.rankingsWomen') : t('leagues.rankingsMen');

  const stats = ranks
      ? [
        { label: t('leagues.rankingsGermany'), value: formatRank(ranks.germany, language) },
        { label: genderLabel, value: formatRank(ranks.germanyGender, language) },
        {
          label: t('leagues.rankingsClub'),
          value: ranks.club !== null ? `${ranks.club}${ranks.clubSize > 0 ? `/${ranks.clubSize}` : ''}` : '–',
        },
        { label: t('leagues.rankingsWorld'), value: formatRank(ranks.world, language) },
      ].filter((stat) => stat.value !== '–')
      : [];

  return (
      <View style={styles.section}>
        <SectionHeader title={t('leagues.rankingsTitle')} />

        <Card style={styles.rankingsCard}>
          <ListRow
              leading={<Avatar icon="podium-outline" tone="neutral" />}
              title={t('leagues.rankingsAndro')}
              subtitle={ranks ? undefined : t('leagues.rankingsNoPlayer')}
              accessibilityLabel={t('leagues.rankingsAndro')}
              onPress={() => router.push('/rankings')}
          />

          {stats.length > 0 ? (
              <View style={[styles.rankingsStats, { borderTopColor: colors.line }]}>
                {stats.map((stat) => (
                    <View key={stat.label} style={styles.rankingsStat}>
                      <Text style={[typeStyles.caption, { color: colors.inkMuted }]} numberOfLines={1}>{stat.label}</Text>
                      <Text style={[typeStyles.numMd, { color: colors.ink }]} numberOfLines={1}>{stat.value}</Text>
                    </View>
                ))}
              </View>
          ) : null}
        </Card>
      </View>
  );
}
