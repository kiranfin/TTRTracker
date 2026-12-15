import { Text, View } from 'react-native';
import { ListGroup } from '@/src/components/ListGroup';
import { SectionHeader } from '@/src/components/SectionHeader';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import type { Leader, PlayerComparisonData, RecentStats } from '../types';
import {
  formatOptionalNumber,
  formatPercent,
  formatSignedAverage,
  formatSignedNumber,
  getLeader,
  getPlayerName,
} from '../utils';
import { styles } from '../styles';

type MetricRow = {
  label: string;
  left?: number | null;
  right?: number | null;
  format: (value?: number | null) => string;
  // Display text when it differs from the number (e.g. record 12:5)
  leftText?: string;
  rightText?: string;
};

// Label on the left, the two values in fixed columns. The better value gets the side color and a dot.
function MetricLine({ row }: { row: MetricRow }) {
  const { colors } = useTheme();
  const leader: Leader = getLeader(row.left, row.right);

  const sideColor = (side: 'left' | 'right') => (side === 'left' ? colors.accentInk : colors.rival);

  const renderValue = (side: 'left' | 'right') => {
    const lead = leader === side;
    const text = side === 'left' ? row.leftText ?? row.format(row.left) : row.rightText ?? row.format(row.right);

    return (
        <View style={styles.metricValueWrap}>
          {lead ? <View style={[styles.leadDot, { backgroundColor: sideColor(side) }]} /> : null}
          <Text style={[typeStyles.numRow, { color: lead ? sideColor(side) : colors.ink }]}>{text}</Text>
        </View>
    );
  };

  return (
      <View style={styles.metricRow}>
        <Text style={[typeStyles.body, styles.metricLabel, { color: colors.ink }]} numberOfLines={2}>
          {row.label}
        </Text>

        {renderValue('left')}
        {renderValue('right')}
      </View>
  );
}

// Column header with the first names, so the value columns are clear without the avatars above.
function MetricsHeader({ leftName, rightName }: { leftName: string; rightName: string }) {
  const { colors } = useTheme();
  const { t } = useI18n();

  return (
      <View style={styles.metricRow}>
        <Text style={[typeStyles.overline, styles.metricLabel, { color: colors.inkSubtle }]}>{t('compare.keyMetrics')}</Text>
        <Text style={[typeStyles.overline, styles.metricHeaderName, { color: colors.accentInk }]} numberOfLines={1}>
          {leftName}
        </Text>
        <Text style={[typeStyles.overline, styles.metricHeaderName, { color: colors.rival }]} numberOfLines={1}>
          {rightName}
        </Text>
      </View>
  );
}

const firstName = (name: string) => name.split(/\s+/)[0] ?? name;

type MetricsTableProps = {
  comparison: PlayerComparisonData;
  leftStats: RecentStats | null;
  rightStats: RecentStats | null;
};

/** Key figures of both players side by side, the better value is highlighted. */
export function MetricsTable({ comparison, leftStats, rightStats }: MetricsTableProps) {
  const { t } = useI18n();

  const rows: MetricRow[] = [
    {
      label: t('compare.currentTtr'),
      left: comparison.left.ratings?.currentTtr,
      right: comparison.right.ratings?.currentTtr,
      format: formatOptionalNumber,
    },
    {
      label: t('compare.qttr'),
      left: comparison.left.ratings?.qttr,
      right: comparison.right.ratings?.qttr,
      format: formatOptionalNumber,
    },
    {
      label: t('compare.peak'),
      left: comparison.left.ratings?.maxTtr,
      right: comparison.right.ratings?.maxTtr,
      format: formatOptionalNumber,
    },
    {
      label: t('compare.lastFive'),
      left: leftStats?.recentDelta5,
      right: rightStats?.recentDelta5,
      format: formatSignedNumber,
    },
    {
      label: t('compare.record'),
      left: leftStats?.winRate,
      right: rightStats?.winRate,
      format: formatPercent,
      leftText: leftStats && leftStats.wins + leftStats.losses > 0 ? `${leftStats.wins}:${leftStats.losses}` : undefined,
      rightText: rightStats && rightStats.wins + rightStats.losses > 0 ? `${rightStats.wins}:${rightStats.losses}` : undefined,
    },
    {
      label: t('compare.quote'),
      left: leftStats?.winRate,
      right: rightStats?.winRate,
      format: formatPercent,
    },
    {
      label: t('compare.averageChange'),
      left: leftStats?.averageDelta,
      right: rightStats?.averageDelta,
      format: formatSignedAverage,
    },
    {
      label: t('compare.bestJump'),
      left: leftStats?.bestGain,
      right: rightStats?.bestGain,
      format: formatSignedNumber,
    },
    {
      label: t('compare.matches'),
      left: leftStats?.matchCount,
      right: rightStats?.matchCount,
      format: formatOptionalNumber,
    },
  ];

  return (
      <View style={styles.section}>
        <SectionHeader title={t('compare.keyMetrics')} meta={t('compare.keyMetricsBasis')} />

        <ListGroup>
          <MetricsHeader
              leftName={firstName(getPlayerName(comparison.left, t))}
              rightName={firstName(getPlayerName(comparison.right, t))}
          />
          {rows.map((row) => (
              <MetricLine key={row.label} row={row} />
          ))}
        </ListGroup>
      </View>
  );
}
