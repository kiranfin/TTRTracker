import { Share } from 'react-native';

import { appAlert } from '@/src/components/AppDialog';
import { addMatchToCalendar } from '@/src/features/calendar/addSingle';
import { buildMatchEvent } from '@/src/features/calendar/event';
import type { useI18n } from '@/src/i18n/I18nProvider';
import { splitLocalDateTime } from '@/src/utils/dates';
import { buildShareUrl, withShareLink } from '@/src/utils/shareLinks';
import type { MatchLocation, MatchRowWithScore, MeetingDetails } from '../types';

type Args = {
  meeting: MeetingDetails | null;
  meetingId: string | undefined;
  homeTeam: string;
  awayTeam: string;
  mainScore: string;
  startText: string | null;
  startRaw: string | undefined;
  startMs: number | null;
  isCompleted: boolean;
  hasStarted: boolean;
  doubles: MatchRowWithScore[];
  singles: MatchRowWithScore[];
  location: MatchLocation | null;
  t: ReturnType<typeof useI18n>['t'];
};

/** Share text and calendar entry of the meeting. */
export function useMatchShareAndCalendar({
  meeting,
  meetingId,
  homeTeam,
  awayTeam,
  mainScore,
  startText,
  startRaw,
  startMs,
  isCompleted,
  hasStarted,
  doubles,
  singles,
  location,
  t,
}: Args) {
  // Share as text with a link to the backend page (which leads into the app or the store). For a finished
  // meeting the single matches are added as lines.
  function shareMatch() {
    const head = t('share.match', { home: homeTeam, score: mainScore, away: awayTeam });
    const details = [meeting?.group_name, startText].filter(Boolean).join(', ');

    const partieLines = isCompleted
      ? [...doubles, ...singles]
          .filter((row) => row.result !== '-')
          .map((row) =>
            t('share.matchLine', {
              home: row.homePlayers.map((player) => player.name).join(' / '),
              away: row.awayPlayers.map((player) => player.name).join(' / '),
              result: row.result,
            }),
          )
      : [];

    const text = [details ? `${head}, ${details}` : head, ...partieLines].join('\n');
    const url = meetingId
      ? buildShareUrl('match', meetingId, {
          h: homeTeam,
          a: awayTeam,
          s: mainScore === 'vs' ? undefined : mainScore,
          l: meeting?.group_name,
          d: startText,
        })
      : null;

    Share.share({ message: withShareLink(text, url) }).catch(() => undefined);
  }

  // Calendar event, only for a meeting that is still ahead
  const startParts = splitLocalDateTime(startRaw);
  const calendarEvent =
    meeting && !isCompleted && !hasStarted && startMs !== null && startMs > Date.now()
      ? buildMatchEvent(
          {
            meetingId,
            homeTeam,
            awayTeam,
            date: startParts.date,
            time: startParts.time,
            location: location?.text,
            league: meeting.group_name ?? undefined,
          },
          t,
        )
      : null;

  async function addToCalendar() {
    if (calendarEvent && (await addMatchToCalendar(calendarEvent)) === 'failed') appAlert(t('calendar.unavailable'));
  }

  return { shareMatch, calendarEvent, addToCalendar };
}
