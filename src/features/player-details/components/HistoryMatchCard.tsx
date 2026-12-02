import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';
import { useI18n } from '@/src/i18n/I18nProvider';
import { openPlayerProfile, searchPlayerByName } from '@/src/navigation/openPlayer';
import { useTheme } from '@/src/theme/ThemeProvider';
import { numeric, typography } from '@/src/theme/typography';
import type { NormalizedTtrHistoryMatch } from '@/src/types/tttracker';
import { styles } from '../styles';

// Ein Einzelspiel im aufgeklappten Verlaufseintrag: Gegner mit TTR, Satzergebnisse, Ergebnis rechts.
// Mit Gegner ID führt ein Tipp zum Profil, sonst zur Suche nach dem Namen (kleines Suchsymbol).
export function HistoryMatchCard({ match }: { match: NormalizedTtrHistoryMatch }) {
  const { colors } = useTheme();
  const { t } = useI18n();

  const hasResult = match.ownSets !== undefined && match.otherSets !== undefined;
  const won = hasResult && (match.ownSets ?? 0) > (match.otherSets ?? 0);
  const resultColor = !hasResult ? colors.mutedText : won ? colors.positive : colors.negative;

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
        <View style={styles.matchDetailMain}>
          <Text style={[typography.bodyStrong, styles.matchDetailName, { color: colors.text }]} numberOfLines={1}>
            {opponentName ?? t('player.unknownOpponent')}
            {match.otherTtr !== undefined ? (
                <Text style={[typography.body, { color: colors.mutedText }]}>{`  ${match.otherTtr}`}</Text>
            ) : null}
          </Text>

          {match.setResults.length > 0 ? (
              <Text style={[typography.label, { color: colors.mutedText }]} numberOfLines={1}>
                {match.setResults.join(' · ')}
              </Text>
          ) : null}
        </View>

        {opensSearch ? <Ionicons name="search-outline" size={15} color={colors.mutedText} /> : null}

        <Text style={[numeric.row, { color: resultColor }]}>
          {hasResult ? `${match.ownSets}:${match.otherSets}` : '–'}
        </Text>
      </>
  );

  if (!tappable) {
    return <View style={[styles.matchDetailCard, { backgroundColor: colors.soft }]}>{content}</View>;
  }

  return (
      <Pressable
          accessibilityRole="link"
          onPress={handlePress}
          style={({ pressed }) => [styles.matchDetailCard, { backgroundColor: colors.soft, opacity: pressed ? 0.7 : 1 }]}
      >
        {content}
      </Pressable>
  );
}
