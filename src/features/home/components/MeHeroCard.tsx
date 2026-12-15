import { Ionicons } from '@expo/vector-icons';
import { Text, View } from 'react-native';
import { ScoreboardCard } from '@/src/components/ScoreboardCard';
import type { Freshness } from '@/src/utils/staleness';
import type { HomeGoal } from '../hooks/useHomeGoal';
import { HomeGoalBar } from './HomeGoalBar';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { font, typeStyles } from '@/src/theme/typography';
import { formatOptionalNumber } from '../utils';
import { styles } from '../styles';

type MeHeroCardProps = {
  currentTtr?: number;
  qTtr?: number;
  maxTtr?: number;
  winRate?: number;
  delta30?: number;
  series: number[];
  // TTR goal from the settings, null without one
  goal: HomeGoal | null;
  loading: boolean;
  error: string | null;
  freshness?: Freshness | null;
  onOpenProfile: () => void;
  onRetry: () => void;
};

const PROFILE_CHEVRON_SIZE = 16;

/**
 * The scoreboard of the home screen in the accent tint: own TTR, change over 30 days, history line, the way to the
 * TTR goal and three key figures.
 */
export function MeHeroCard({
                             currentTtr,
                             qTtr,
                             maxTtr,
                             winRate,
                             delta30,
                             series,
                             goal,
                             loading,
                             error,
                             freshness = null,
                             onOpenProfile,
                             onRetry,
                           }: MeHeroCardProps) {
  const { colors } = useTheme();
  const { t } = useI18n();

  return (
      <ScoreboardCard
          label={t('home.yourTtr')}
          labelRight={
            <View style={styles.profileLink}>
              <Text style={[typeStyles.bodySm, font('600'), { color: colors.inkMuted }]}>{t('home.profileLink')}</Text>
              <Ionicons name="chevron-forward" size={PROFILE_CHEVRON_SIZE} color={colors.inkMuted} />
            </View>
          }
          value={currentTtr}
          delta={typeof delta30 === 'number' ? delta30 : undefined}
          deltaSuffix={t('home.in30Days')}
          series={series}
          footer={goal ? <HomeGoalBar goal={goal} /> : null}
          stats={[
            { label: t('home.qTtr'), value: formatOptionalNumber(qTtr) },
            { label: t('home.bestValue'), value: formatOptionalNumber(maxTtr) },
            { label: t('home.winRate'), value: typeof winRate === 'number' ? `${winRate} %` : '–' },
          ]}
          freshness={freshness}
          loading={loading}
          error={error}
          onRetry={onRetry}
          retryLabel={t('common.retry')}
          onPress={onOpenProfile}
          accessibilityLabel={t('home.yourTtr')}
      />
  );
}
