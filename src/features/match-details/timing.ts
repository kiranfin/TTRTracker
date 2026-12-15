import type { MeetingDetails } from './types';
import { toNumber } from './utils';

/** What the report says about whether and when the meeting runs. */
export type MeetingTiming = {
  isCompleted: boolean;
  /** start_date and scheduled are UTC timestamps, Date.parse reads them directly. */
  startRaw: string | undefined;
  startMs: number | null;
  homeMatches: number | undefined;
  guestMatches: number | undefined;
  /** Meetings not played yet report 0:0, where "vs" belongs and not a result. */
  hasStarted: boolean;
};

export function getMeetingTiming(meeting: MeetingDetails | null): MeetingTiming {
  const isCompleted = Boolean(meeting?.is_completed || meeting?.is_meeting_complete);
  const startRaw = meeting?.start_date ?? meeting?.scheduled ?? undefined;
  const parsedStart = startRaw ? Date.parse(startRaw) : Number.NaN;
  const homeMatches = toNumber(meeting?.matches_home);
  const guestMatches = toNumber(meeting?.matches_guest);

  const hasStarted =
    Boolean(meeting?.live || meeting?.is_completed || meeting?.is_meeting_complete) ||
    (homeMatches ?? 0) + (guestMatches ?? 0) > 0;

  return {
    isCompleted,
    startRaw,
    startMs: Number.isFinite(parsedStart) ? parsedStart : null,
    homeMatches,
    guestMatches,
    hasStarted,
  };
}
