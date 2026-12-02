import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { ListGroup } from '@/src/components/ListGroup';
import { SectionHeader } from '@/src/components/SectionHeader';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { font, numeric, typography } from '@/src/theme/typography';
import { openPlayerProfile } from '@/src/navigation/openPlayer';
import type { MatchPlayer, MatchRowWithScore, MeetingClub } from '../types';
import { styles } from '../styles';

type PlayerNamesProps = {
  players: MatchPlayer[];
  club?: MeetingClub;
  won: boolean;
  align: 'left' | 'right';
};

// Namen einer Seite. Spieler mit nuid sind einzeln tippbar (Doppel: jeder Name für sich), das Aussehen bleibt gleich.
function PlayerNames({ players, club, won, align }: PlayerNamesProps) {
  const { colors } = useTheme();
  const textStyle = [
    typography.body,
    styles.playerName,
    { color: colors.text, ...font(won ? '700' : '500') },
    align === 'right' ? styles.awayName : null,
  ];

  return (
      <View style={styles.playerNames}>
        {players.map((player, index) => {
          const label = (
              <Text style={textStyle} numberOfLines={1} ellipsizeMode="tail">
                {player.name}
              </Text>
          );

          const { nuid } = player;
          if (!nuid) return <View key={`${player.name}-${index}`}>{label}</View>;

          return (
              <Pressable
                  key={`${player.name}-${index}`}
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
                  // Die Tippfläche soll nur den Namen umfassen, nicht die ganze Zeile
                  style={({ pressed }) => [
                    { alignSelf: align === 'right' ? 'flex-end' : 'flex-start', maxWidth: '100%' },
                    pressed && { opacity: 0.6 },
                  ]}
              >
                {label}
              </Pressable>
          );
        })}
      </View>
  );
}

type MatchLineProps = {
  row: MatchRowWithScore;
  homeClub?: MeetingClub;
  awayClub?: MeetingClub;
};

// Eine Partie: Heim links, Sätze in der Mitte, Gast rechts; darunter Satzergebnisse und Zwischenstand.
function MatchLine({ row, homeClub, awayClub }: MatchLineProps) {
  const { colors } = useTheme();

  return (
      <View style={styles.matchLine}>
        <View style={styles.playerRow}>
          <PlayerNames players={row.homePlayers} club={homeClub} won={row.winner === 'home'} align="left" />
          <View style={[styles.resultBox, { backgroundColor: colors.soft }]}>
            <Text style={[numeric.row, { color: colors.text }]}>{row.result || '-'}</Text>
          </View>
          <PlayerNames players={row.awayPlayers} club={awayClub} won={row.winner === 'guest'} align="right" />
        </View>

        <View style={styles.matchMetaRow}>
          <Text style={[typography.label, styles.setsText, { color: colors.mutedText }]} numberOfLines={1}>
            {row.sets.length > 0 ? row.sets.join(' · ') : row.name}
          </Text>
          <Text style={[typography.label, { color: colors.mutedText }]}>{row.runningScore}</Text>
        </View>
      </View>
  );
}

type MatchSectionProps = {
  title: string;
  rows: MatchRowWithScore[];
  // Verein je Seite, damit das Spielerprofil Verband und Vereinsnummer bekommt
  homeClub?: MeetingClub;
  awayClub?: MeetingClub;
  // Ab so vielen Partien wird der Rest hinter "weitere anzeigen" versteckt
  collapseAfter?: number;
};

export function MatchSection({ title, rows, homeClub, awayClub, collapseAfter }: MatchSectionProps) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const [expanded, setExpanded] = useState(false);

  const limit = collapseAfter && !expanded ? collapseAfter : rows.length;
  const hidden = rows.length - limit;

  return (
      <View style={styles.section}>
        <SectionHeader variant="label" title={title} />

        <ListGroup>
          {rows.slice(0, limit).map((row) => (
              <MatchLine key={row.id} row={row} homeClub={homeClub} awayClub={awayClub} />
          ))}
          {hidden > 0 ? (
              <Pressable
                  accessibilityRole="button"
                  onPress={() => setExpanded(true)}
                  style={({ pressed }) => [styles.moreRow, { opacity: pressed ? 0.6 : 1 }]}
              >
                <Text style={[typography.metaStrong, styles.moreText, { color: colors.primary }]}>
                  {t('match.showMore', { count: hidden })}
                </Text>
              </Pressable>
          ) : null}
        </ListGroup>
      </View>
  );
}
