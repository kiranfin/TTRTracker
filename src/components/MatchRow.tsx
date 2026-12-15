import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useI18n } from '../i18n/I18nProvider';
import { radius, size, space } from '../theme/spacing';
import { useTheme } from '../theme/ThemeProvider';
import { displayText, font, typeStyles } from '../theme/typography';
import type { ScheduleMatchStatus } from '../types/tttracker';
import { ClubLogo } from './ClubLogo';
import { DateBlock } from './DateBlock';
import { LiveDot } from './LiveDot';
import { ScorePair } from './ScorePair';

// Club of one side, only for the small logo before the team name
export type MatchRowClub = {
  organization?: string;
  clubNumber?: string;
};

export type MatchResult = 'win' | 'loss' | 'draw';

type MatchRowProps = {
  homeTeam: string;
  awayTeam: string;
  homeScore?: string;
  awayScore?: string;
  homeClub?: MatchRowClub;
  awayClub?: MatchRowClub;
  status: ScheduleMatchStatus;
  time?: string;
  // ISO date; shows a DateBlock in the left slot of a match that has not been played
  date?: string;
  // Extra line under the teams, e.g. league and matchday
  meta?: string;
  // Name of the viewer's own team: highlighted, and the result marker is computed from its side
  highlightTeam?: string;
};

type MatchRowPressProps = MatchRowProps & { onPress?: () => void };

const LOGO_SIZE = 22;
const MARKER_SIZE = 26;
const SCORE_MIN_WIDTH = 32;

const statusKeys = {
  completed: 'status.completed',
  live: 'status.live',
  free: 'status.free',
  postponed: 'status.postponed',
  scheduled: 'status.scheduled',
} as const;

const markerKeys = {
  win: 'status.markerWin',
  loss: 'status.markerLoss',
  draw: 'status.markerDraw',
} as const;

function toNumber(value?: string) {
  const parsed = Number(value);
  return value !== undefined && value !== '' && Number.isFinite(parsed) ? parsed : undefined;
}

/** Result of the viewer's own side, or undefined when the score is unknown or the own team is not in the match. */
export function getMatchResult(
  homeScore: number | undefined,
  awayScore: number | undefined,
  ownSide: 'home' | 'away' | undefined,
): MatchResult | undefined {
  if (homeScore === undefined || awayScore === undefined || !ownSide) return undefined;
  if (homeScore === awayScore) return 'draw';

  const homeWon = homeScore > awayScore;

  return homeWon === (ownSide === 'home') ? 'win' : 'loss';
}

/** One letter marker (S / N / U): the match from the viewer's side. Never color alone, the letter carries it. */
export function ResultMarker({ result }: { result: MatchResult }) {
  const { colors } = useTheme();
  const { t } = useI18n();

  const palette = {
    win: { background: colors.positiveSoft, text: colors.positive },
    loss: { background: colors.negativeSoft, text: colors.negative },
    draw: { background: colors.surfaceSunken, text: colors.inkMuted },
  }[result];

  return (
    <View style={[styles.marker, { backgroundColor: palette.background }]}>
      <Text style={[displayText(13, '700'), { color: palette.text }]}>{t(markerKeys[result])}</Text>
    </View>
  );
}

/** Match row for schedules and results: marker or date, both teams (winner in semibold, loser quieter), score on the right. */
export function MatchRow({
  homeTeam,
  awayTeam,
  homeScore,
  awayScore,
  homeClub,
  awayClub,
  status,
  time,
  date,
  meta,
  highlightTeam,
  onPress,
}: MatchRowPressProps) {
  const { colors } = useTheme();
  const { t } = useI18n();

  const showScore = status === 'completed' || status === 'live';
  const home = toNumber(homeScore);
  const away = toNumber(awayScore);
  const live = status === 'live';

  const isOwn = (team: string) => Boolean(highlightTeam) && team.trim() === highlightTeam?.trim();
  const ownSide = isOwn(homeTeam) ? 'home' : isOwn(awayTeam) ? 'away' : undefined;
  const result = status === 'completed' ? getMatchResult(home, away, ownSide) : undefined;

  const homeWins = showScore && home !== undefined && away !== undefined && home > away;
  const awayWins = showScore && home !== undefined && away !== undefined && away > home;

  const logo = (club?: MatchRowClub) =>
    club?.organization && club.clubNumber ? (
      <ClubLogo organization={club.organization} clubNumber={club.clubNumber} size={LOGO_SIZE} fallback="none" />
    ) : null;

  // The losing side is quieter; the own team keeps its accent color.
  const teamColor = (team: string, loses: boolean) => (isOwn(team) ? colors.accentInk : loses ? colors.inkMuted : colors.ink);

  const teamLine = (team: string, club: MatchRowClub | undefined, wins: boolean, loses: boolean) => (
    <View style={styles.team}>
      {logo(club)}
      <Text
        style={[
          typeStyles.body,
          styles.teamName,
          { color: teamColor(team, loses), ...font(wins || isOwn(team) ? '600' : '400') },
        ]}
        numberOfLines={1}
      >
        {team}
      </Text>
    </View>
  );

  const content = (
    <>
      <View style={styles.line}>
        {result ? <ResultMarker result={result} /> : null}
        {!result && status === 'scheduled' && date ? <DateBlock date={date} /> : null}

        <View style={styles.teams}>
          {teamLine(homeTeam, homeClub, homeWins, awayWins)}
          {teamLine(awayTeam, awayClub, awayWins, homeWins)}
        </View>

        {showScore ? (
          <View style={styles.scores}>
            {live ? (
              <View style={styles.liveTag}>
                <LiveDot color={colors.live} />
                <Text style={[typeStyles.caption, { color: colors.live }]}>{t(statusKeys.live)}</Text>
              </View>
            ) : null}
            <ScorePair
              home={homeScore ?? '-'}
              guest={awayScore ?? '-'}
              winner={homeWins ? 'home' : awayWins ? 'guest' : null}
              live={live}
            />
          </View>
        ) : (
          // Time and date sit one step below the teams, so the teams lead the row
          <Text style={[typeStyles.numRow, { color: colors.inkMuted }]} numberOfLines={1}>
            {status === 'scheduled' ? time || t('club.timeOpen') : t(statusKeys[status])}
          </Text>
        )}
      </View>

      {meta ? (
        <Text style={[typeStyles.caption, { color: colors.inkSubtle }]} numberOfLines={1}>
          {meta}
        </Text>
      ) : null}
    </>
  );

  if (!onPress) return <View style={styles.row}>{content}</View>;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${homeTeam} - ${awayTeam}`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceSunken }]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: size.row,
    paddingHorizontal: space[4],
    paddingVertical: space[3],
    justifyContent: 'center',
    gap: space[1],
  },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
  },
  marker: {
    width: MARKER_SIZE,
    height: MARKER_SIZE,
    borderRadius: radius.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  teams: {
    flex: 1,
    minWidth: 0,
  },
  team: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2] - 2,
  },
  teamName: {
    flexShrink: 1,
  },
  scores: {
    minWidth: SCORE_MIN_WIDTH,
    alignItems: 'flex-end',
  },
  liveTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[1],
  },
});
