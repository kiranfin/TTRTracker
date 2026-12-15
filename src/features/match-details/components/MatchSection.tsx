import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';
import { ListGroup } from '@/src/components/ListGroup';
import { ScorePair } from '@/src/components/ScorePair';
import { SectionHeader } from '@/src/components/SectionHeader';
import { useI18n } from '@/src/i18n/I18nProvider';
import { openPlayerProfile } from '@/src/navigation/openPlayer';
import { useTheme } from '@/src/theme/ThemeProvider';
import { font, typeStyles } from '@/src/theme/typography';
import { getRowState } from '../progress';
import { splitScore } from '../score';
import type { MatchPlayer, MatchRowWithScore, MeetingClub } from '../types';
import { styles } from '../styles';

type PlayerNamesProps = {
  players: MatchPlayer[];
  club?: MeetingClub;
  won: boolean;
  muted: boolean;
};

const TROPHY_SIZE = 14;

// Names of one side on one line ("Müller / Krüger"), the winning side with a trophy in front. Players with a nuid are
// tappable one by one, the look stays the same.
function PlayerNames({ players, club, won, muted }: PlayerNamesProps) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const textStyle = [typeStyles.body, { color: muted ? colors.inkMuted : colors.ink, ...font(won ? '600' : '400') }];

  return (
    <View style={styles.playerNames}>
      {won ? (
        <Ionicons
          name="trophy"
          size={TROPHY_SIZE}
          color={colors.accentInk}
          style={styles.trophy}
          accessibilityLabel={t('match.winner')}
        />
      ) : null}
      {players.map((player, index) => {
        const label = (
          <Text style={textStyle} numberOfLines={1}>
            {player.name}
          </Text>
        );
        const separator = index > 0 ? <Text style={textStyle}> / </Text> : null;
        const { nuid } = player;

        if (!nuid) {
          return (
            <View key={`${player.name}-${index}`} style={styles.playerNames}>
              {separator}
              {label}
            </View>
          );
        }

        return (
          <View key={`${player.name}-${index}`} style={styles.playerNames}>
            {separator}
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={player.fullName ?? player.name}
              hitSlop={6}
              onPress={() =>
                openPlayerProfile({
                  nuid,
                  name: player.fullName ?? player.name,
                  organization: club?.organization,
                  clubNumber: club?.clubNumber,
                })
              }
              style={({ pressed }) => (pressed ? { opacity: 0.6 } : null)}
            >
              {label}
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

type MatchLineProps = {
  row: MatchRowWithScore;
  label: string;
  live: boolean;
  homeClub?: MeetingClub;
  awayClub?: MeetingClub;
};

type MatchResultProps = {
  result: string;
  winner: MatchRowWithScore['winner'];
  running: boolean;
};

// The result as two numbers, or the raw text when it is not a pair.
function MatchResult({ result, winner, running }: MatchResultProps) {
  const { colors } = useTheme();
  const score = splitScore(result);

  if (!score) return <Text style={[typeStyles.numLg, { color: running ? colors.live : colors.ink }]}>{result}</Text>;

  return <ScorePair home={score.home} guest={score.guest} winner={winner} live={running} />;
}

// One match: number, both sides stacked (the loser quieter) with the sets below, the result on the right. A running
// match is tinted and says "läuft" in words, so the live state never rests on color alone.
function MatchLine({ row, label, live, homeClub, awayClub }: MatchLineProps) {
  const { colors } = useTheme();
  const { t } = useI18n();

  const state = getRowState(row, live);
  const open = state === 'open';
  const running = state === 'running';
  const accent = running ? colors.live : colors.inkMuted;

  const setsText = [row.sets.join(' · '), running ? t('match.running') : ''].filter(Boolean).join(' ');

  return (
    <View style={[styles.matchLine, running && { backgroundColor: colors.liveSoft }]}>
      <Text style={[typeStyles.numRow, styles.matchNumber, { color: running ? colors.live : colors.inkMuted }]}>{label}</Text>

      <View style={styles.matchTeams}>
        <PlayerNames players={row.homePlayers} club={homeClub} won={row.winner === 'home'} muted={open || row.winner === 'guest'} />
        <PlayerNames players={row.awayPlayers} club={awayClub} won={row.winner === 'guest'} muted={open || row.winner === 'home'} />
        {setsText ? (
          <Text style={[typeStyles.caption, { color: accent }]} numberOfLines={1}>
            {setsText}
          </Text>
        ) : null}
      </View>

      <View style={styles.matchScore}>
        {open ? (
          <Text style={[typeStyles.bodySm, font('500'), { color: colors.inkMuted }]}>{t('match.open')}</Text>
        ) : (
          <>
            <MatchResult result={row.result} winner={row.winner} running={running} />
            <Text style={[typeStyles.caption, { color: colors.inkMuted }]}>{t('match.standing', { score: row.runningScore })}</Text>
          </>
        )}
      </View>
    </View>
  );
}

type MatchSectionProps = {
  title: string;
  rows: MatchRowWithScore[];
  live: boolean;
  // Club per side, so the player profile gets federation and club number
  homeClub?: MeetingClub;
  awayClub?: MeetingClub;
};

/** All matches of one kind (singles or doubles), shown at once without expanding. Doubles are numbered D1, D2, ... */
export function MatchSection({ title, rows, live, homeClub, awayClub }: MatchSectionProps) {
  return (
    <View style={styles.section}>
      <SectionHeader title={title} />

      <ListGroup>
        {rows.map((row, index) => (
          <MatchLine
            key={row.id}
            row={row}
            label={`${row.type === 'double' ? 'D' : ''}${index + 1}`}
            live={live}
            homeClub={homeClub}
            awayClub={awayClub}
          />
        ))}
      </ListGroup>
    </View>
  );
}
