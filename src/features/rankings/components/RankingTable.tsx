import { Pressable, Text, View } from 'react-native';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { numeric, typography } from '@/src/theme/typography';
import type { AndroRankingEntry } from '@/src/types/tttracker';
import { styles } from '../styles';
import { entryName, entryTtr, formatRank } from '../utils';

type RankingRowProps = {
  rank: number | null;
  entry: AndroRankingEntry;
  highlighted?: boolean;
  onPress?: () => void;
};

// Rang, Spieler mit Verein darunter, Q-TTR. Die eigene Zeile ist in Akzentfarbe hinterlegt.
export function RankingRow({ rank, entry, highlighted, onPress }: RankingRowProps) {
  const { colors } = useTheme();
  const { language } = useI18n();
  const ttr = entryTtr(entry);
  const name = entryName(entry);
  const club = entry.club_name?.trim();

  const content = (
      <>
        <Text
            style={[numeric.small, styles.rankCell, styles.rankText, { color: highlighted ? colors.primary : colors.mutedText }]}
            numberOfLines={1}
        >
          {formatRank(rank, language)}
        </Text>
        <View style={styles.playerCell}>
          <Text style={[typography.bodyStrong, { color: colors.text }]} numberOfLines={1}>
            {name}
          </Text>
          {club ? (
              <Text style={[typography.meta, { color: colors.mutedText }]} numberOfLines={1}>
                {club}
              </Text>
          ) : null}
        </View>
        <Text style={[numeric.row, styles.ttrCell, { color: colors.text }]} numberOfLines={1}>
          {ttr !== null ? Math.round(ttr) : '–'}
        </Text>
      </>
  );

  const rowStyle = [styles.row, highlighted && { backgroundColor: colors.primarySoft }];

  if (!onPress) return <View style={rowStyle}>{content}</View>;

  return (
      <Pressable
          accessibilityRole="button"
          accessibilityLabel={club ? `${name}, ${club}` : name}
          onPress={onPress}
          style={({ pressed }) => [rowStyle, pressed && { backgroundColor: colors.soft }]}
      >
        {content}
      </Pressable>
  );
}

// Kopfzeile der Tabelle. In der Liste bleibt sie beim Scrollen oben stehen, darum mit oberen Ecken und Rand.
export function RankingTableHeader({ framed }: { framed?: boolean }) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const label = [typography.caption, { color: colors.mutedText }];

  return (
      <View
          style={[
            styles.headerRow,
            { backgroundColor: colors.soft },
            framed && [styles.listHeaderFrame, { borderColor: colors.border }],
          ]}
      >
        <Text style={[...label, styles.rankCell]} numberOfLines={1}>{t('rankings.columnRank')}</Text>
        <Text style={[...label, styles.playerCell]} numberOfLines={1}>{t('rankings.columnPlayer')}</Text>
        <Text style={[...label, styles.ttrCell]} numberOfLines={1}>{t('rankings.columnTtr')}</Text>
      </View>
  );
}

type RankingListRowProps = RankingRowProps & {
  first: boolean;
  last: boolean;
};

// Eine Zeile der durchgehenden Liste. Rand und Ecken setzt jede Zeile selbst, zusammen ergeben sie die Karte.
export function RankingListRow({ first, last, ...row }: RankingListRowProps) {
  const { colors } = useTheme();

  return (
      <View
          style={[
            styles.listCell,
            { backgroundColor: colors.card, borderColor: colors.border },
            last && styles.listCellLast,
          ]}
      >
        {first ? null : <View style={[styles.divider, { backgroundColor: colors.border }]} />}
        <RankingRow {...row} />
      </View>
  );
}
