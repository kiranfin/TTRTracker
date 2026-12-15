import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';
import { getMatchResult, ResultMarker } from '@/src/components/MatchRow';
import { useI18n } from '@/src/i18n/I18nProvider';
import { openPlayerProfile, searchPlayerByName } from '@/src/navigation/openPlayer';
import { useTheme } from '@/src/theme/ThemeProvider';
import { font, typeStyles } from '@/src/theme/typography';
import type { NormalizedTtrHistoryMatch } from '@/src/types/tttracker';
import { styles } from '../styles';

const SEARCH_ICON_SIZE = 16;

/**
 * A single match inside an expanded history entry: result marker, opponent with TTR, set scores, result on the right.
 * With an opponent id a tap opens the profile, otherwise it searches for the name (small search icon).
 */
export function HistoryMatchCard({ match }: { match: NormalizedTtrHistoryMatch }) {
  const { colors } = useTheme();
  const { t } = useI18n();

  const hasResult = match.ownSets !== undefined && match.otherSets !== undefined;
  const result = getMatchResult(match.ownSets, match.otherSets, 'home');

  const opponentName = match.otherPlayerName;
  const nuid = match.otherPersonId;
  const opensSearch = Boolean(opponentName) && !nuid;
  const tappable = Boolean(nuid) || opensSearch;

  function handlePress() {
    if (nuid) {
      openPlayerProfile({ nuid, name: opponentName });
    } else if (opponentName) {
      searchPlayerByName(opponentName);
    }
  }

  const content = (
      <>
        <View style={styles.matchDetailMarker}>{result ? <ResultMarker result={result} /> : null}</View>

        <View style={styles.matchDetailMain}>
          <Text
              style={[typeStyles.body, font(result === 'win' ? '600' : '400'), { color: colors.ink }]}
              numberOfLines={1}
          >
            {opponentName ?? t('player.unknownOpponent')}
            {match.otherTtr !== undefined ? (
                <Text style={[typeStyles.body, { color: colors.inkMuted }]}>{`  ${match.otherTtr}`}</Text>
            ) : null}
          </Text>

          {match.setResults.length > 0 ? (
              <Text style={[typeStyles.caption, { color: colors.inkMuted }]} numberOfLines={1}>
                {match.setResults.join(' · ')}
              </Text>
          ) : null}
        </View>

        {opensSearch ? <Ionicons name="search-outline" size={SEARCH_ICON_SIZE} color={colors.inkSubtle} /> : null}

        <Text style={[typeStyles.numRow, { color: colors.ink }]}>
          {hasResult ? `${match.ownSets}:${match.otherSets}` : '–'}
        </Text>
      </>
  );

  if (!tappable) {
    return <View style={styles.matchDetailCard}>{content}</View>;
  }

  return (
      <Pressable
          accessibilityRole="link"
          onPress={handlePress}
          style={({ pressed }) => [styles.matchDetailCard, pressed && { backgroundColor: colors.surfaceSunken }]}
      >
        {content}
      </Pressable>
  );
}
