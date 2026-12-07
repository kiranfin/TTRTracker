import { openMatch } from '@/src/features/match-details/navigation';
import { MatchHighlightCard } from '@/src/components/MatchHighlightCard';
import { appAlert } from '@/src/components/AppDialog';
import { addMatchToCalendar } from '@/src/features/calendar/addSingle';
import { buildMatchEvent } from '@/src/features/calendar/event';
import { useI18n } from '@/src/i18n/I18nProvider';
import { formatShortWeekdayDate } from '@/src/utils/dates';
import type { ClubScheduleMatch } from '../types';

// Nächstes Spiel des Vereins, gleiche Karte wie auf der Startseite. Ohne kommendes Spiel bleibt der Platz leer,
// der Spielplan Tab zeigt dann ohnehin alles.
export function NextMatchCard({ match }: { match: ClubScheduleMatch | null }) {
  const { t, language } = useI18n();

  if (!match) return null;

  const canOpen = Boolean(match.id) && match.status !== 'free';
  const event = buildMatchEvent(
      {
        meetingId: match.id,
        homeTeam: match.homeTeam,
        awayTeam: match.awayTeam,
        date: match.date,
        time: match.time,
        endTime: match.endTime,
        location: [match.venue, match.street, [match.zip, match.city].filter(Boolean).join(' ')].filter(Boolean).join(', '),
        league: match.leagueName,
        round: match.roundName,
      },
      t,
  );

  async function addToCalendar() {
    if (event && (await addMatchToCalendar(event)) === 'failed') appAlert(t('calendar.unavailable'));
  }

  return (
      <MatchHighlightCard
          badge={t('home.nextMatch')}
          dateLabel={formatShortWeekdayDate(match.date, language, match.time)}
          homeTeam={match.homeTeam}
          awayTeam={match.awayTeam}
          footer={match.leagueName || undefined}
          action={event ? { label: t('calendar.addMatch'), icon: 'calendar-outline', onPress: () => void addToCalendar() } : undefined}
          onPress={
            canOpen
                ? () => openMatch(match)
                : undefined
          }
      />
  );
}
