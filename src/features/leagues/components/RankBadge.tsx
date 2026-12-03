import { Ionicons } from '@expo/vector-icons';
import { Text, View } from 'react-native';
import { useTheme } from '@/src/theme/ThemeProvider';
import { numeric } from '@/src/theme/typography';
import { styles } from '../styles';
import type { LeagueStanding, MyLeague } from '../types';

// Platz der eigenen Mannschaft in der Liga, bei einer gemerkten Liga ohne Platz ein Stern.
export function RankBadge({ league, standing }: { league: MyLeague; standing?: LeagueStanding }) {
  const { colors } = useTheme();

  if (league.source === 'favorite' && !standing?.rank) {
    return (
        <View style={[styles.rankBadge, { backgroundColor: colors.soft }]}>
          <Ionicons name="star" size={15} color={colors.warning} />
        </View>
    );
  }

  const first = standing?.rank === '1';

  return (
      <View style={[styles.rankBadge, { backgroundColor: first ? `${colors.positive}24` : colors.primarySoft }]}>
        <Text style={[numeric.small, styles.rankText, { color: first ? colors.positive : colors.primary }]}>
          {standing?.rank ? `${standing.rank}.` : '–'}
        </Text>
      </View>
  );
}
