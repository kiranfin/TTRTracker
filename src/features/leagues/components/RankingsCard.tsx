import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { SectionHeader } from '@/src/components/SectionHeader';
import { formatRank } from '@/src/features/rankings/utils';
import type { MyRanks } from '@/src/features/rankings/types';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { numeric, typography } from '@/src/theme/typography';
import { styles } from '../styles';

type RankingsCardProps = {
  ranks: MyRanks | null;
};

// Abschnitt "Ranglisten" ganz oben in den Ligen: Karte in Akzentfarbe, die zur Andro Rangliste führt. Mit
// eigenem Spieler stehen die Plätze darauf, sonst nur Titel und Pfeil.
export function RankingsCard({ ranks }: RankingsCardProps) {
  const { colors } = useTheme();
  const { t, language } = useI18n();
  const foreground = colors.primaryForeground;
  const subtle = { color: foreground, opacity: 0.86 };

  const genderLabel = ranks?.gender === 'w' ? t('leagues.rankingsWomen') : t('leagues.rankingsMen');

  const stats = ranks
      ? [
        { label: genderLabel, value: formatRank(ranks.germanyGender, language) },
        {
          label: t('leagues.rankingsClub'),
          value: ranks.club !== null ? `${ranks.club}${ranks.clubSize > 0 ? `/${ranks.clubSize}` : ''}` : '–',
        },
        { label: t('leagues.rankingsWorld'), value: formatRank(ranks.world, language) },
      ]
      : [];

  return (
      <View style={styles.section}>
        <SectionHeader variant="label" title={t('leagues.rankingsTitle')} />

        <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('leagues.rankingsAndro')}
            onPress={() => router.push('/rankings')}
            style={({ pressed }) => [styles.rankingsCard, { backgroundColor: colors.primary, opacity: pressed ? 0.92 : 1 }]}
        >
          <View style={styles.rankingsHeader}>
            <View style={styles.rankingsTitleBlock}>
              <Text style={[typography.bodyStrong, { color: foreground }]}>{t('leagues.rankingsAndro')}</Text>

              {!ranks ? <Text style={[typography.meta, subtle]}>{t('leagues.rankingsNoPlayer')}</Text> : null}
            </View>

            <Ionicons name="chevron-forward" size={20} color={foreground} />
          </View>

          {ranks && ranks.germany !== null ? (
              <View style={styles.rankingsMain}>
                <Text style={[numeric.large, { color: foreground }]}>{formatRank(ranks.germany, language)}</Text>
                <Text style={[typography.metaStrong, subtle]}>{t('leagues.rankingsGermany')}</Text>
              </View>
          ) : null}

          {stats.length > 0 ? (
              <View style={[styles.rankingsStats, { borderTopColor: 'rgba(255,255,255,0.22)' }]}>
                {stats.map((stat) => (
                    <View key={stat.label} style={styles.rankingsStat}>
                      <Text style={[numeric.stat, { color: foreground }]} numberOfLines={1}>{stat.value}</Text>
                      <Text style={[typography.label, subtle]} numberOfLines={1}>{stat.label}</Text>
                    </View>
                ))}
              </View>
          ) : null}
        </Pressable>
      </View>
  );
}
