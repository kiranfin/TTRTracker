import { Fragment } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { numeric, typography } from '@/src/theme/typography';
import type { AndroRankingEntry } from '@/src/types/tttracker';
import { styles } from '../styles';
import { entryName, entryPosition, entryTtr, formatRank } from '../utils';

type RankingRowProps = {
  rank: number | null;
  entry: AndroRankingEntry;
  highlighted?: boolean;
  onPress?: () => void;
};

// Eine Zeile in einer Zeile: Rang, Spieler, Verein, Q-TTR. Die eigene Zeile ist in Akzentfarbe hinterlegt.
export function RankingRow({ rank, entry, highlighted, onPress }: RankingRowProps) {
  const { colors } = useTheme();
  const { language } = useI18n();
  const ttr = entryTtr(entry);
  const name = entryName(entry);

  const content = (
      <>
        <Text style={[numeric.small, styles.rankCell, styles.rankText, { color: highlighted ? colors.primary : colors.mutedText }]} numberOfLines={1}>
          {formatRank(rank, language)}
        </Text>
        <Text style={[typography.bodyStrong, styles.playerCell, { color: colors.text }]} numberOfLines={1}>
          {name}
        </Text>
        <Text style={[typography.meta, styles.clubCell, { color: colors.mutedText }]} numberOfLines={1}>
          {entry.club_name?.trim() || '–'}
        </Text>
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
          accessibilityLabel={name}
          onPress={onPress}
          style={({ pressed }) => [rowStyle, pressed && { backgroundColor: colors.soft }]}
      >
        {content}
      </Pressable>
  );
}

export function RankingTableHeader() {
  const { colors } = useTheme();
  const { t } = useI18n();
  const label = [typography.caption, { color: colors.mutedText }];

  return (
      <View style={[styles.headerRow, { backgroundColor: colors.soft }]}>
        <Text style={[...label, styles.rankCell]} numberOfLines={1}>{t('rankings.columnRank')}</Text>
        <Text style={[...label, styles.playerCell]} numberOfLines={1}>{t('rankings.columnPlayer')}</Text>
        <Text style={[...label, styles.clubCell]} numberOfLines={1}>{t('rankings.columnClub')}</Text>
        <Text style={[...label, styles.ttrCell]} numberOfLines={1}>{t('rankings.columnTtr')}</Text>
      </View>
  );
}

type RankingTableProps = {
  entries: AndroRankingEntry[];
  page: number;
  pageSize: number;
  ownNuid?: string | null;
  // Beim Blättern bleibt die alte Seite stehen, leicht abgeblendet.
  dimmed?: boolean;
  onPressEntry: (entry: AndroRankingEntry) => void;
};

export function RankingTable({ entries, page, pageSize, ownNuid, dimmed, onPressEntry }: RankingTableProps) {
  const { colors } = useTheme();

  return (
      <View
          style={[
            styles.table,
            { backgroundColor: colors.card, borderColor: colors.border, opacity: dimmed ? 0.55 : 1 },
          ]}
      >
        <RankingTableHeader />

        {entries.map((entry, index) => (
            <Fragment key={`${entry.person_id ?? 'row'}:${index}`}>
              {index > 0 ? <View style={[styles.divider, { backgroundColor: colors.border }]} /> : null}
              <RankingRow
                  rank={entryPosition(entry, page, pageSize, index)}
                  entry={entry}
                  highlighted={Boolean(ownNuid) && entry.person_id === ownNuid}
                  onPress={entry.person_id ? () => onPressEntry(entry) : undefined}
              />
            </Fragment>
        ))}
      </View>
  );
}
