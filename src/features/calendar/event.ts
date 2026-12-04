import type { Translate } from '@/src/features/notifications/texts';
import { getNextMatchStartMs } from '@/src/features/widget/snapshot';
import { buildShareUrl } from '@/src/utils/shareLinks';

// Der Termin zu einem Spiel. Datum und Uhrzeit im Spielplan sind schon lokale Zeit des Geräts (splitLocalDateTime).

const HOUR_MS = 60 * 60 * 1000;
// Ein Spiel dauert gut drei Stunden, wenn der Spielplan kein Ende nennt
const DEFAULT_DURATION_MS = 3 * HOUR_MS;

export type MatchEventInput = {
  meetingId?: string;
  homeTeam: string;
  awayTeam: string;
  // "2026-10-26" und "19:30" in lokaler Zeit
  date?: string;
  time?: string;
  endTime?: string;
  // Fertiger Ort ("Sporthalle, Hauptstr. 1, 12345 Stadt") oder nur Halle und Stadt
  location?: string;
  league?: string;
  round?: string;
};

export type MatchEvent = {
  title: string;
  startDate: Date;
  endDate: Date;
  allDay: boolean;
  location?: string;
  notes: string;
};

/** Beginn in Millisekunden, null ohne Datum. */
export function getMatchEventStart(input: Pick<MatchEventInput, 'date' | 'time'>) {
  return getNextMatchStartMs(input);
}

function getEnd(input: MatchEventInput, start: number) {
  const end = input.time && input.endTime ? getNextMatchStartMs({ date: input.date, time: input.endTime }) : null;

  return end !== null && end > start ? end : start + DEFAULT_DURATION_MS;
}

/** Der Termin. Ohne Datum gibt es keinen, ohne Uhrzeit wird es ein ganztägiger Termin. */
export function buildMatchEvent(input: MatchEventInput, t: Translate): MatchEvent | null {
  const start = getMatchEventStart(input);

  if (start === null) return null;

  const allDay = !input.time;
  const link = input.meetingId
    ? buildShareUrl('match', input.meetingId, { h: input.homeTeam, a: input.awayTeam, l: input.league, d: input.date })
    : null;
  const notes = [[input.league, input.round].filter(Boolean).join(' · '), link, t('calendar.notesApp')].filter(Boolean).join('\n');

  return {
    title: t('calendar.eventTitle', { home: input.homeTeam, away: input.awayTeam }),
    startDate: new Date(start),
    endDate: new Date(allDay ? start + 24 * HOUR_MS : getEnd(input, start)),
    allDay,
    location: input.location || undefined,
    notes,
  };
}
