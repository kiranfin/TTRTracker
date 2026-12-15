import { Pressable, Text, View } from 'react-native';
import { ListGroup } from '@/src/components/ListGroup';
import { SectionHeader } from '@/src/components/SectionHeader';
import { useI18n } from '@/src/i18n/I18nProvider';
import { openPlayerProfile } from '@/src/navigation/openPlayer';
import { useTheme } from '@/src/theme/ThemeProvider';
import { font, typeStyles } from '@/src/theme/typography';
import { getRowState } from '../progress';
import type { MatchPlayer, MatchRowWithScore, MeetingClub } from '../types';
import { styles } from '../styles';

type PlayerNamesProps = {
  players: MatchPlayer[];
  club?: MeetingClub;
  won: boolean;
  muted: boolean;
};

// Names of one side on one line ("Müller / Krüger"). Players with a nuid are tappable one by one, the look stays the same.
function PlayerNames({ players, club, won, muted }: PlayerNamesProps) {
  const { colors } = useTheme();
  const textStyle = [typeStyles.body, { color: muted ? colors.inkMuted : colors.ink, ...font(won ? '600' : '400') }];

  return (
    <View style={styles.playerNames}>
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

// One match: number, both sides stacked with the sets below, the result on the right. A running match is tinted
// and says "läuft" in words, so the live state never rests on color alone.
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
        <PlayerNames players={row.homePlayers} club={homeClub} won={row.winner === 'home'} muted={open} />
        <PlayerNames players={row.awayPlayers} club={awayClub} won={row.winner === 'guest'} muted={open} />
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
            <Text style={[typeStyles.numMd, { color: running ? colors.live : colors.ink }]}>{row.result}</Text>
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
