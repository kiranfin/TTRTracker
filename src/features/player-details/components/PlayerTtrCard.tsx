import { Text, View } from 'react-native';
import { Badge } from '@/src/components/Badge';
import { Button } from '@/src/components/Button';
import { Card } from '@/src/components/Card';
import { DeltaPill } from '@/src/components/Delta';
import { ScoreboardCard } from '@/src/components/ScoreboardCard';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import type { PlayerRatingSource } from '@/src/types/tttracker';
import { formatDate } from '@/src/utils/normalizers';
import { styles } from '../styles';

type PlayerTtrCardProps = {
  ttr?: number;
  ttrDate?: string;
  ttrSource?: PlayerRatingSource;
  monthlyDelta?: number;
  // The own profile gets the scoreboard, other players a normal card.
  isMeProfile: boolean;
  compareLabel: string;
  onCompare: () => void;
};

/** The TTR of the shown player: scoreboard for the own profile, surface card for everyone else. */
export function PlayerTtrCard({ ttr, ttrDate, ttrSource, monthlyDelta, isMeProfile, compareLabel, onCompare }: PlayerTtrCardProps) {
  const { colors } = useTheme();
  const { t } = useI18n();

  const label = ttrDate ? t('player.ttrAsOf', { date: formatDate(ttrDate) }) : 'TTR';
  const delta = typeof monthlyDelta === 'number' ? monthlyDelta : undefined;
  const sourceTone = ttrSource === 'official' ? 'pos' : 'neutral';
  const sourceBadge = (onBoard: boolean) =>
      ttr !== undefined && ttrSource ? (
          <Badge tone={sourceTone} onBoard={onBoard}>
            {t(`player.ratingSource.${ttrSource}`)}
          </Badge>
      ) : undefined;

  const compareButton = (
      <Button variant="secondary" size="sm" icon="swap-horizontal" onPress={onCompare}>
        {compareLabel}
      </Button>
  );

  if (isMeProfile) {
    return (
        <View style={styles.ttrCardWrap}>
          <ScoreboardCard
              label={label}
              labelRight={sourceBadge(true)}
              value={ttr}
              delta={delta}
              deltaSuffix={t('home.in30Days')}
          />
          <View style={styles.ttrActions}>{compareButton}</View>
        </View>
    );
  }

  return (
      <Card style={styles.ttrCard}>
        <View style={styles.ttrCardHead}>
          <Text style={[typeStyles.bodySm, styles.ttrLabel, { color: colors.inkMuted }]} numberOfLines={1}>
            {label}
          </Text>
          {sourceBadge(false)}
        </View>

        <View style={styles.ttrRow}>
          <Text style={[typeStyles.numXl, { color: colors.ink }]}>{ttr !== undefined ? ttr : '–'}</Text>
          {delta !== undefined ? <DeltaPill value={delta} suffix={t('home.in30Days')} /> : null}
        </View>

        <View style={styles.ttrActions}>{compareButton}</View>
      </Card>
  );
}
