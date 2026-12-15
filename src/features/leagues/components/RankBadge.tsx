import { Ionicons } from '@expo/vector-icons';
import { Text, View } from 'react-native';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import { styles } from '../styles';
import type { LeagueStanding, MyLeague } from '../types';

const STAR_SIZE = 16;

/** Place of the own team in the league; a saved league without a place shows a star. First place is green. */
export function RankBadge({ league, standing }: { league: MyLeague; standing?: LeagueStanding }) {
  const { colors } = useTheme();

  if (league.source === 'favorite' && !standing?.rank) {
    return (
        <View style={[styles.rankBadge, { backgroundColor: colors.surfaceSunken }]}>
          <Ionicons name="star" size={STAR_SIZE} color={colors.warning} />
        </View>
    );
  }

  const first = standing?.rank === '1';

  return (
      <View style={[styles.rankBadge, { backgroundColor: first ? colors.positiveSoft : colors.accentSoft }]}>
        <Text style={[typeStyles.numRow, { color: first ? colors.positive : colors.accentInk }]}>
          {standing?.rank ? `${standing.rank}.` : '–'}
        </Text>
      </View>
  );
}
