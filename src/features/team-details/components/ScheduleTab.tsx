import { openMatch } from '@/src/features/match-details/navigation';
import { View } from 'react-native';
import { Button } from '@/src/components/Button';
import { useTeamCalendar } from '@/src/features/calendar/useTeamCalendar';
import { EmptyState } from '@/src/components/EmptyState';
import { ListGroup } from '@/src/components/ListGroup';
import { MatchRow } from '@/src/components/MatchRow';
import { SectionHeader } from '@/src/components/SectionHeader';
import { useI18n } from '@/src/i18n/I18nProvider';
import { clubForList } from '@/src/storage/clubLogos';
import type { TeamContext, ScheduleSummary, TeamScheduleMatch } from '../types';
import { formatDateLabel } from '../utils';
import { styles } from '../styles';

// Open matches carry their date in the date block, played ones in the meta line.
function getMatchMeta(match: TeamScheduleMatch, language: ReturnType<typeof useI18n>['language']) {
  const showDate = match.status !== 'scheduled' || !match.date;

  return [showDate ? formatDateLabel(match.date, language) : undefined, match.roundName].filter(Boolean).join(' · ');
}

function MatchList({ matches, team }: { matches: TeamScheduleMatch[]; team: TeamContext }) {
  const { language } = useI18n();

  // The route name is often just "Erwachsene II", the schedule has the full name. We find it through the ID.
  const ownMatch = matches.find((match) => match.homeTeamId === team.teamId || match.awayTeamId === team.teamId);
  const ownName = ownMatch ? (ownMatch.homeTeamId === team.teamId ? ownMatch.homeTeam : ownMatch.awayTeam) : team.teamName;

  return (
      <ListGroup>
        {matches.map((match, index) => {
          const canOpen = Boolean(match.id) && match.status !== 'free';

          return (
              <MatchRow
                  key={`${match.id ?? 'no-id'}-${index}`}
                  homeTeam={match.homeTeam}
                  awayTeam={match.awayTeam}
                  homeScore={match.homeScore}
                  awayScore={match.awayScore}
                  homeClub={clubForList(team.association, match.homeClubId)}
                  awayClub={clubForList(team.association, match.awayClubId)}
                  status={match.status}
                  time={match.time}
                  date={match.date}
                  meta={getMatchMeta(match, language)}
                  highlightTeam={ownName}
                  onPress={
                    canOpen
                        ? () => openMatch(match, team)
                        : undefined
                  }
              />
          );
        })}
      </ListGroup>
  );
}

/** Open and completed matches of the team, in the same row style as club and league. */
export function ScheduleTab({
                              matches,
                              team,
                            }: {
  matches: TeamScheduleMatch[];
  team: TeamContext;
  summary: ScheduleSummary;
}) {
  const { t } = useI18n();
  const calendar = useTeamCalendar({ teamId: team.teamId, teamName: team.teamName }, matches);

  const upcoming = matches.filter((match) => match.status !== 'completed');
  const completed = matches.filter((match) => match.status === 'completed');

  if (matches.length === 0) {
    return <EmptyState icon="calendar-outline" title={t('team.scheduleEmpty')} />;
  }

  return (
      <View style={styles.stack}>
        {calendar.available || calendar.tracked ? (
            <View style={styles.section}>
              <Button variant="outline" icon={calendar.tracked ? 'refresh-outline' : 'calendar-outline'} loading={calendar.busy} onPress={() => void calendar.sync()}>
                {calendar.tracked ? t('calendar.update') : t('calendar.addAll')}
              </Button>
              {calendar.tracked ? (
                  <Button variant="ghost" icon="trash-outline" disabled={calendar.busy} onPress={() => void calendar.remove()}>
                    {t('calendar.remove')}
                  </Button>
              ) : null}
            </View>
        ) : null}

        {upcoming.length > 0 ? (
            <View style={styles.section}>
              <SectionHeader title={`${t('team.openGames')} (${upcoming.length})`} />
              <MatchList matches={upcoming} team={team} />
            </View>
        ) : null}

        {completed.length > 0 ? (
            <View style={styles.section}>
              <SectionHeader title={`${t('team.completedGames')} (${completed.length})`} />
              <MatchList matches={completed} team={team} />
            </View>
        ) : null}
      </View>
  );
}
