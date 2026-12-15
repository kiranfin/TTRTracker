import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { EmptyState } from '@/src/components/EmptyState';
import { ListGroup } from '@/src/components/ListGroup';
import { ListRow } from '@/src/components/ListRow';
import { SectionHeader } from '@/src/components/SectionHeader';
import { StatStrip } from '@/src/components/StatStrip';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import type { TeamBalance, RoundFilter } from '../types';
import { formatPercent, roundFilterLabel } from '../utils';
import { styles } from '../styles';
import { PositionBadge } from './PositionBadge';

/** Balances: overview for the chosen period, below it per player appearances, record and quote. */
export function BalancesTab({
                              balances,
                              summary,
                              roundFilter,
                            }: {
  balances: TeamBalance[];
  summary: { pointsWon: number; pointsLost: number; quote?: number };
  roundFilter: RoundFilter;
}) {
  const { colors } = useTheme();
  const { t } = useI18n();

  if (balances.length === 0) {
    return <EmptyState icon="stats-chart-outline" title={t('team.balancesEmpty')} />;
  }

  return (
      <View style={styles.stack}>
        <StatStrip
            items={[
              { label: t('team.period'), value: roundFilterLabel(roundFilter, t) },
              { label: t('team.points'), value: `${summary.pointsWon}:${summary.pointsLost}` },
              { label: t('team.quote'), value: formatPercent(summary.quote) },
            ]}
        />

        <View style={styles.section}>
          <SectionHeader title={t('team.playerBalances')} />

          <ListGroup>
            {balances.map((balance, index) => (
                <ListRow
                    key={`${balance.playerId ?? balance.name}-${index}`}
                    leading={<PositionBadge label={balance.rank ?? String(index + 1)} />}
                    title={balance.name}
                    subtitle={balance.meetingsCount ? t('team.appearancesValue', { count: balance.meetingsCount }) : undefined}
                    chevron={false}
                    trailing={
                      <View style={styles.valueBlock}>
                        <Text style={[typeStyles.numRow, { color: colors.ink }]}>
                          {`${balance.pointsWon ?? '0'}:${balance.pointsLost ?? '0'}`}
                        </Text>
                        <Text style={[typeStyles.caption, { color: colors.inkMuted }]}>{formatPercent(balance.quote)}</Text>
                      </View>
                    }
                    onPress={
                      balance.playerId
                          ? () =>
                              router.push({
                                pathname: '/player/[nuid]',
                                params: { nuid: balance.playerId!, name: balance.name },
                              })
                          : undefined
                    }
                />
            ))}
          </ListGroup>
        </View>
      </View>
  );
}
