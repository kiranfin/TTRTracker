import { Pressable, Text, View } from 'react-native';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import type { AndroRankingEntry } from '@/src/types/tttracker';
import { styles } from '../styles';
import { entryName, entryTtr, formatRank, RANK_COLUMN_MIN_WIDTH } from '../utils';

type RankingRowProps = {
  rank: number | null;
  entry: AndroRankingEntry;
  highlighted?: boolean;
  onPress?: () => void;
  // Width of the rank column, the same in every row of a table (see getRankColumnWidth)
  rankWidth?: number;
};

/** Rank, player with club below, Q-TTR. The own row is tinted with the soft accent. */
export function RankingRow({ rank, entry, highlighted, onPress, rankWidth = RANK_COLUMN_MIN_WIDTH }: RankingRowProps) {
  const { colors } = useTheme();
  const { language } = useI18n();
  const ttr = entryTtr(entry);
  const name = entryName(entry);
  const club = entry.club_name?.trim();

  const content = (
      <>
        <Text
            style={[typeStyles.numRow, { width: rankWidth, color: highlighted ? colors.accentInk : colors.inkMuted }]}
            numberOfLines={1}
        >
          {formatRank(rank, language)}
        </Text>
        <View style={styles.playerCell}>
          <Text style={[typeStyles.bodyStrong, { color: highlighted ? colors.accentInk : colors.ink }]} numberOfLines={1}>
            {name}
          </Text>
          {club ? (
              <Text style={[typeStyles.caption, { color: colors.inkMuted }]} numberOfLines={1}>
                {club}
              </Text>
          ) : null}
        </View>
        <Text style={[typeStyles.numRow, styles.ttrCell, { color: colors.ink }]} numberOfLines={1}>
          {ttr !== null ? Math.round(ttr) : '–'}
        </Text>
      </>
  );

  const rowStyle = [styles.row, highlighted && { backgroundColor: colors.accentSoft }];

  if (!onPress) return <View style={rowStyle}>{content}</View>;

  return (
      <Pressable
          accessibilityRole="button"
          accessibilityLabel={club ? `${name}, ${club}` : name}
          onPress={onPress}
          style={({ pressed }) => [rowStyle, pressed && { backgroundColor: colors.surfaceSunken }]}
      >
        {content}
      </Pressable>
  );
}

/** Header row of the table. In the list it stays at the top while scrolling, hence the upper corners and border. */
export function RankingTableHeader({ framed, rankWidth = RANK_COLUMN_MIN_WIDTH }: { framed?: boolean; rankWidth?: number }) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const label = [typeStyles.overline, { color: colors.inkSubtle }];

  return (
      <View
          style={[
            styles.headerRow,
            { backgroundColor: colors.surface, borderBottomColor: colors.line },
            framed && [styles.listHeaderFrame, { borderColor: colors.line }],
          ]}
      >
        <Text style={[...label, { width: rankWidth }]} numberOfLines={1}>{t('rankings.columnRank')}</Text>
        <Text style={[...label, styles.playerCell]} numberOfLines={1}>{t('rankings.columnPlayer')}</Text>
        <Text style={[...label, styles.ttrCell]} numberOfLines={1}>{t('rankings.columnTtr')}</Text>
      </View>
  );
}

type RankingListRowProps = RankingRowProps & {
  first: boolean;
  last: boolean;
};

/** One row of the continuous list. Each row sets its own border and corners, together they form the card. */
export function RankingListRow({ first, last, ...row }: RankingListRowProps) {
  const { colors } = useTheme();

  return (
      <View
          style={[
            styles.listCell,
            { backgroundColor: colors.surface, borderColor: colors.line },
            last && styles.listCellLast,
          ]}
      >
        {first ? null : <View style={[styles.divider, { backgroundColor: colors.line }]} />}
        <RankingRow {...row} />
      </View>
  );
}
