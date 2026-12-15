import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { EmptyState } from '@/src/components/EmptyState';
import { ListGroup } from '@/src/components/ListGroup';
import { ListRow } from '@/src/components/ListRow';
import { SectionHeader } from '@/src/components/SectionHeader';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import type { TeamPlayer } from '../types';
import { styles } from '../styles';
import { PositionBadge } from './PositionBadge';

/** Lineup: position on the left, name with status, TTR on the right. */
export function LineupTab({ players }: { players: TeamPlayer[] }) {
  const { colors } = useTheme();
  const { t } = useI18n();

  if (players.length === 0) {
    return <EmptyState icon="people-outline" title={t('team.lineupEmpty')} />;
  }

  return (
      <View style={styles.section}>
        <SectionHeader title={t('team.lineup')} meta={t('team.lineupSubtitle')} />

        <ListGroup>
          {players.map((player, index) => (
              <ListRow
                  key={`${player.id ?? player.name}-${index}`}
                  leading={<PositionBadge label={player.rank ?? String(index + 1)} />}
                  title={player.name}
                  subtitle={[player.status, player.foreignerType].filter(Boolean).join(' · ') || undefined}
                  chevron={false}
                  trailing={player.qttr ? <Text style={[typeStyles.numRow, { color: colors.ink }]}>{player.qttr}</Text> : undefined}
                  onPress={
                    player.id
                        ? () =>
                            router.push({
                              pathname: '/player/[nuid]',
                              params: { nuid: player.id!, name: player.name },
                            })
                        : undefined
                  }
              />
          ))}
        </ListGroup>
      </View>
  );
}
