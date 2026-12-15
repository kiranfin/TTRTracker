import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { radius, space } from '../theme/spacing';
import type { AppColors } from '../theme/colors';
import { useTheme } from '../theme/ThemeProvider';
import { font, numeralText, typeStyles } from '../theme/typography';

// up: promotion, down: relegation, playoff: relegation or promotion playoff
export type LeagueTableZone = 'up' | 'down' | 'playoff';

export type LeagueTableRow = {
  id: string;
  rank: number | string;
  team: string;
  played: number | string;
  // Games won and lost, e.g. "98:52"
  games?: string;
  // Difference of the games, e.g. "+4"
  diff?: string;
  points: number | string;
  zone?: LeagueTableZone;
  // Shown before the team name, e.g. the club logo
  leading?: ReactNode;
};

type LeagueTableProps = {
  rows: LeagueTableRow[];
  // The viewer's team, tinted accent soft
  highlightId?: string;
  onPressRow?: (row: LeagueTableRow) => void;
  labels: {
    team: string;
    played: string;
    games?: string;
    // Header of the diff column; the column shows only when a row has a diff
    diff?: string;
    points: string;
    // Legend text for the zone bars; the legend shows only for zones that occur
    promotion?: string;
    relegation?: string;
    playoff?: string;
  };
};

const RANK_WIDTH = 32;
const NUMBER_WIDTH = 40;
const GAMES_WIDTH = 64;
const ZONE_BAR_WIDTH = 4;
const ZONE_BAR_HEIGHT = 16;
// Below these widths the columns collapse: first "Spiele" (games), then "Sp." (played).
const HIDE_GAMES_BELOW = 360;
const HIDE_PLAYED_BELOW = 330;

function getZoneColor(zone: LeagueTableZone, colors: AppColors) {
  return zone === 'up' ? colors.positive : zone === 'down' ? colors.negative : colors.warning;
}

/** League standings: rank, team, played, games, points. Promotion and relegation ranks carry a small colored bar. */
export function LeagueTable({ rows, highlightId, onPressRow, labels }: LeagueTableProps) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const showGames = width >= HIDE_GAMES_BELOW && rows.some((row) => row.games !== undefined);
  const showPlayed = width >= HIDE_PLAYED_BELOW;

  const hasUp = rows.some((row) => row.zone === 'up');
  const hasDown = rows.some((row) => row.zone === 'down');
  const hasPlayoff = rows.some((row) => row.zone === 'playoff');
  const showDiff = rows.some((row) => row.diff !== undefined);

  const headerStyle = [typeStyles.overline, { color: colors.inkSubtle }];

  return (
    <View>
      <View style={[styles.row, styles.header, { borderBottomColor: colors.line }]}>
        <Text style={[headerStyle, styles.rank]}>#</Text>
        <Text style={[headerStyle, styles.team]}>{labels.team}</Text>
        {showPlayed ? <Text style={[headerStyle, styles.number]}>{labels.played}</Text> : null}
        {showDiff ? <Text style={[headerStyle, styles.number]}>{labels.diff ?? ''}</Text> : null}
        {showGames ? <Text style={[headerStyle, styles.games]}>{labels.games ?? ''}</Text> : null}
        <Text style={[headerStyle, styles.number]}>{labels.points}</Text>
      </View>

      {rows.map((row, index) => {
        const own = row.id === highlightId;
        const cells = (
          <>
            <View style={styles.rank}>
              {row.zone ? (
                <View style={[styles.zone, { backgroundColor: getZoneColor(row.zone, colors) }]} />
              ) : null}
              <Text style={[styles.numeral, { color: colors.inkMuted }]}>{row.rank}</Text>
            </View>

            <View style={[styles.team, styles.teamCell]}>
              {row.leading}
              <Text
                style={[
                  typeStyles.body,
                  styles.teamName,
                  { color: own ? colors.accentInk : colors.ink, ...font(own ? '600' : '400') },
                ]}
                numberOfLines={1}
              >
                {row.team}
              </Text>
            </View>

            {showPlayed ? <Text style={[styles.numeral, styles.number, { color: colors.ink }]}>{row.played}</Text> : null}
            {showDiff ? <Text style={[styles.numeral, styles.number, { color: colors.inkMuted }]}>{row.diff ?? ''}</Text> : null}
            {showGames ? <Text style={[styles.numeral, styles.games, { color: colors.ink }]}>{row.games ?? '–'}</Text> : null}
            <Text style={[styles.numeral, styles.number, { color: colors.ink }]}>{row.points}</Text>
          </>
        );

        const rowStyle = [
          styles.row,
          { backgroundColor: own ? colors.accentSoft : 'transparent' },
          index < rows.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.line },
        ];

        return onPressRow ? (
          <Pressable
            key={row.id}
            accessibilityRole="button"
            accessibilityLabel={`${row.rank}. ${row.team}, ${row.points} ${labels.points}`}
            onPress={() => onPressRow(row)}
            style={rowStyle}
          >
            {cells}
          </Pressable>
        ) : (
          <View key={row.id} style={rowStyle}>
            {cells}
          </View>
        );
      })}

      {(hasUp && labels.promotion) || (hasDown && labels.relegation) || (hasPlayoff && labels.playoff) ? (
        <View style={styles.legend}>
          {hasUp && labels.promotion ? (
            <LegendItem color={colors.positive} label={labels.promotion} />
          ) : null}
          {hasDown && labels.relegation ? (
            <LegendItem color={colors.negative} label={labels.relegation} />
          ) : null}
          {hasPlayoff && labels.playoff ? (
            <LegendItem color={colors.warning} label={labels.playoff} />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function LegendItem({ color, label }: { color: string; label: string }) {
  const { colors } = useTheme();

  return (
    <View style={styles.legendItem}>
      <View style={[styles.zone, { backgroundColor: color }]} />
      <Text style={[typeStyles.caption, { color: colors.inkMuted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: space[3] - 1,
    paddingHorizontal: space[2],
    gap: space[2],
  },
  header: {
    paddingVertical: space[2] + 2,
    borderBottomWidth: 1,
  },
  rank: {
    width: RANK_WIDTH,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[1],
  },
  team: {
    flex: 1,
    minWidth: 0,
  },
  teamCell: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  teamName: {
    flexShrink: 1,
  },
  number: {
    width: NUMBER_WIDTH,
    textAlign: 'right',
  },
  games: {
    width: GAMES_WIDTH,
    textAlign: 'right',
  },
  numeral: {
    ...numeralText(15),
  },
  zone: {
    width: ZONE_BAR_WIDTH,
    height: ZONE_BAR_HEIGHT,
    borderRadius: radius.xs / 3,
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space[4],
    // The table sits in a card without padding, so the legend needs its own space at the bottom
    paddingVertical: space[3],
    paddingHorizontal: space[2],
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
});
