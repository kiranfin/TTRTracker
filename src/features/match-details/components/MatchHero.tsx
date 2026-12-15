import { Pressable, Text, View } from 'react-native';
import { getInitials } from '@/src/components/Avatar';
import { Badge } from '@/src/components/Badge';
import { ClubLogo } from '@/src/components/ClubLogo';
import { ScoreboardCard, useScoreboardColors, type ScoreboardStat } from '@/src/components/ScoreboardCard';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { displayText, font, numeralText, typeStyles } from '@/src/theme/typography';
import type { Freshness } from '@/src/utils/staleness';
import type { MatchProgress, MatchTimelineCell } from '../progress';
import type { MatchSideLink, MeetingClub } from '../types';
import { LOGO_SIZE, SCORE_SIZE, styles } from '../styles';
import { MatchTimeline } from './MatchTimeline';

const INITIALS_SIZE = 15;

type TeamSideProps = {
  name: string;
  // The other side won: this one is dimmed
  lost: boolean;
  won: boolean;
  club?: MeetingClub;
  link: MatchSideLink | null;
  onOpenTeam: (link: MatchSideLink) => void;
};

// A team with its club logo. Without a logo the initials show on a round tile. Tappable when a league context exists.
function TeamSide({ name, won, lost, club, link, onOpenTeam }: TeamSideProps) {
  const { colors } = useTheme();
  const board = useScoreboardColors();

  const initialsBadge = (
    <View style={[styles.heroBadge, { backgroundColor: colors.surface }]}>
      <Text style={[displayText(INITIALS_SIZE, '700'), { color: board.number }]}>{getInitials(name)}</Text>
    </View>
  );

  const content = (
    <>
      <ClubLogo
        organization={club?.organization}
        clubNumber={club?.clubNumber}
        uri={club?.logoUrl}
        size={LOGO_SIZE}
        fallback={initialsBadge}
      />
      <Text
        style={[typeStyles.h6, styles.heroTeam, { color: lost ? board.muted : board.text, ...font(won ? '700' : '600') }]}
        numberOfLines={3}
      >
        {name}
      </Text>
    </>
  );

  if (!link) return <View style={styles.heroTeamWrap}>{content}</View>;

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={name}
      onPress={() => onOpenTeam(link)}
      hitSlop={8}
      style={({ pressed }) => [styles.heroTeamWrap, { opacity: pressed ? 0.7 : 1 }]}
    >
      {content}
    </Pressable>
  );
}

type MatchHeroProps = {
  league?: string;
  homeTeam: string;
  awayTeam: string;
  score: string;
  status: string;
  live: boolean;
  homeWon: boolean;
  awayWon: boolean;
  homeLink: MatchSideLink | null;
  awayLink: MatchSideLink | null;
  homeClub?: MeetingClub;
  awayClub?: MeetingClub;
  onOpenTeam: (link: MatchSideLink) => void;
  // Sets and balls of the whole meeting
  stats: ScoreboardStat[];
  // null before the start, when there is nothing to count yet
  progress: MatchProgress | null;
  // One square per match in playing order; null before the lineup is known
  timeline: MatchTimelineCell[] | null;
  freshness: Freshness | null;
};

/** The scoreboard of a match report: league and live badge, both teams around the score, timeline, progress and totals. */
export function MatchHero({
  league,
  homeTeam,
  awayTeam,
  score,
  status,
  live,
  homeWon,
  awayWon,
  homeLink,
  awayLink,
  homeClub,
  awayClub,
  onOpenTeam,
  stats,
  progress,
  timeline,
  freshness,
}: MatchHeroProps) {
  const board = useScoreboardColors();
  const { t } = useI18n();

  const progressParts = progress
    ? [
        t('match.playedOf', { played: progress.played, total: progress.total }),
        progress.running > 0 ? t('match.runningCount', { count: progress.running }) : null,
      ].filter(Boolean)
    : [];

  return (
    <ScoreboardCard
      label={league ?? t('match.detailsTitle')}
      labelRight={
        <Badge tone={live ? 'live' : 'neutral'}>
          {status}
        </Badge>
      }
      stats={stats}
      freshness={freshness}
    >
      <View style={styles.heroGrid}>
        <TeamSide name={homeTeam} won={homeWon} lost={awayWon} club={homeClub} link={homeLink} onOpenTeam={onOpenTeam} />

        <View style={styles.heroScore}>
          <Text style={[numeralText(SCORE_SIZE), { color: score === 'vs' ? board.muted : board.number }]}>{score}</Text>
        </View>

        <TeamSide name={awayTeam} won={awayWon} lost={homeWon} club={awayClub} link={awayLink} onOpenTeam={onOpenTeam} />
      </View>

      {timeline && timeline.length > 0 ? <MatchTimeline cells={timeline} homeTeam={homeTeam} awayTeam={awayTeam} /> : null}

      {progressParts.length > 0 ? (
        <View style={styles.heroProgress}>
          {progressParts.map((part) => (
            <Text key={part} style={[typeStyles.bodySm, { color: board.muted }]}>
              {part}
            </Text>
          ))}
        </View>
      ) : null}
    </ScoreboardCard>
  );
}
