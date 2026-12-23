import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Calendar from 'expo-calendar';
import { Platform } from 'react-native';

import type { Translate } from '@/src/features/notifications/texts';
import type { TeamScheduleMatch } from '@/src/features/team-details/types';
import { buildMatchEvent, getMatchEventStart, type MatchEvent } from './event';

// The whole schedule of a team in the own calendar "MyTTR Tracker". The app remembers which match belongs to
// which event so a second run updates instead of creating duplicates and a reschedule is followed.

const STORAGE_CALENDAR_ID = 'tttracker.calendar.id';
const STORAGE_EVENTS = 'tttracker.calendar.events';
const CALENDAR_NAME = 'MyTTR Tracker';

type TrackedEvent = { eventId: string; teamId: string; date: string };
type TrackedEvents = Record<string, TrackedEvent>;

export type SyncResult = { created: number; updated: number; removed: number };

export type PermissionState = 'granted' | 'denied';

async function readTracked(): Promise<TrackedEvents> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_EVENTS);
    const parsed = raw ? (JSON.parse(raw) as unknown) : null;

    return parsed && typeof parsed === 'object' ? (parsed as TrackedEvents) : {};
  } catch {
    return {};
  }
}

function writeTracked(tracked: TrackedEvents) {
  return AsyncStorage.setItem(STORAGE_EVENTS, JSON.stringify(tracked));
}

/** Asks for the permission if needed. */
export async function ensureCalendarPermission(): Promise<PermissionState> {
  const current = await Calendar.getCalendarPermissionsAsync();

  if (current.granted) return 'granted';

  const requested = await Calendar.requestCalendarPermissionsAsync();

  return requested.granted ? 'granted' : 'denied';
}

async function createCalendar(color: string): Promise<string> {
  const base = { title: CALENDAR_NAME, color, entityType: Calendar.EntityTypes.EVENT };

  if (Platform.OS === 'ios') {
    const defaultCalendar = await Calendar.getDefaultCalendarAsync();

    return Calendar.createCalendarAsync({ ...base, source: defaultCalendar.source });
  }

  return Calendar.createCalendarAsync({
    ...base,
    name: 'mytt-tracker',
    ownerAccount: CALENDAR_NAME,
    accessLevel: Calendar.CalendarAccessLevel.OWNER,
    source: { isLocalAccount: true, name: CALENDAR_NAME, type: Calendar.SourceType.LOCAL },
  });
}

/**
 * The own calendar. Stored id first, then a calendar of the same name (after a reinstall), otherwise a new
 * one.
 */
async function getOrCreateCalendar(color: string): Promise<string> {
  const calendars = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
  const stored = await AsyncStorage.getItem(STORAGE_CALENDAR_ID);
  const existing = calendars.find((calendar) => calendar.id === stored) ?? calendars.find((calendar) => calendar.title === CALENDAR_NAME && calendar.allowsModifications);
  const id = existing?.id ?? (await createCalendar(color));

  if (id !== stored) await AsyncStorage.setItem(STORAGE_CALENDAR_ID, id);

  return id;
}

function toDetails(event: MatchEvent): Partial<Calendar.Event> {
  return {
    title: event.title,
    startDate: event.startDate,
    endDate: event.endDate,
    allDay: event.allDay,
    location: event.location ?? '',
    notes: event.notes,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  };
}

async function eventExists(eventId: string) {
  try {
    await Calendar.getEventAsync(eventId);

    return true;
  } catch {
    return false;
  }
}

async function deleteEvent(eventId: string) {
  try {
    await Calendar.deleteEventAsync(eventId);
  } catch {
    // If the event was already deleted in the calendar, the goal is reached
  }
}

export type TeamRef = { teamId: string; teamName: string };

/** A match that is still ahead and has a number (only for that there is an event). */
function isSyncable(match: TeamScheduleMatch, now: number) {
  if (!match.id || match.status === 'free' || match.status === 'completed') return false;

  const start = getMatchEventStart(match);

  return start !== null && start >= now - 3 * 60 * 60 * 1000;
}

export function countSyncableMatches(matches: TeamScheduleMatch[], now = Date.now()) {
  return matches.filter((match) => isSyncable(match, now)).length;
}

/** Are there events entered for this team? */
export async function hasTeamSchedule(teamId: string) {
  const tracked = await readTracked();

  return Object.values(tracked).some((entry) => entry.teamId === teamId);
}

/**
 * Adds all upcoming matches of the team or updates them. Matches that are no longer in the schedule disappear
 * from the calendar. Throws an error if the calendar is not reachable.
 */
export async function syncTeamSchedule(team: TeamRef, matches: TeamScheduleMatch[], t: Translate, color: string): Promise<SyncResult> {
  const now = Date.now();
  const calendarId = await getOrCreateCalendar(color);
  const tracked = await readTracked();
  const result: SyncResult = { created: 0, updated: 0, removed: 0 };
  const seen = new Set<string>();

  for (const match of matches) {
    if (!isSyncable(match, now)) continue;

    const meetingId = match.id as string;
    const event = buildMatchEvent(
      {
        meetingId,
        homeTeam: match.homeTeam,
        awayTeam: match.awayTeam,
        date: match.date,
        time: match.time,
        location: [match.locationLabel, match.locationCity].filter(Boolean).join(', '),
        round: match.roundName,
      },
      t,
    );

    if (!event) continue;

    seen.add(meetingId);

    const known = tracked[meetingId];

    if (known && (await eventExists(known.eventId))) {
      await Calendar.updateEventAsync(known.eventId, toDetails(event));
      result.updated += 1;
    } else {
      const eventId = await Calendar.createEventAsync(calendarId, toDetails(event));

      tracked[meetingId] = { eventId, teamId: team.teamId, date: match.date ?? '' };
      result.created += 1;
    }

    tracked[meetingId].date = match.date ?? '';
  }

  // Events of this team that are no longer in the schedule (upcoming only, past ones stay as a memory)
  const day = new Date(now);
  const today = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;

  for (const [meetingId, entry] of Object.entries(tracked)) {
    if (entry.teamId !== team.teamId || seen.has(meetingId) || entry.date < today) continue;

    await deleteEvent(entry.eventId);
    delete tracked[meetingId];
    result.removed += 1;
  }

  await writeTracked(tracked);

  return result;
}

/** Deletes all events of the team from the calendar. Returns the count. */
export async function removeTeamSchedule(teamId: string): Promise<number> {
  const tracked = await readTracked();
  let removed = 0;

  for (const [meetingId, entry] of Object.entries(tracked)) {
    if (entry.teamId !== teamId) continue;

    await deleteEvent(entry.eventId);
    delete tracked[meetingId];
    removed += 1;
  }

  await writeTracked(tracked);

  return removed;
}

/**
 * Follows the event of a rescheduled match if the match is entered. Without an entry or without permission
 * nothing happens, errors stay silent (the reschedule is reported anyway).
 */
export async function updateCalendarEventIfTracked(match: { id?: string; date?: string; time?: string; endTime?: string }) {
  try {
    if (!match.id) return;

    const tracked = await readTracked();
    const entry = tracked[match.id];

    if (!entry) return;

    // Never ask for the permission here: there is no dialog in the background
    if (!(await Calendar.getCalendarPermissionsAsync()).granted) return;

    const start = getMatchEventStart(match);

    if (start === null || !(await eventExists(entry.eventId))) return;

    const allDay = !match.time;
    const end = (match.time && match.endTime ? getMatchEventStart({ date: match.date, time: match.endTime }) : null) ?? start + 3 * 60 * 60 * 1000;

    await Calendar.updateEventAsync(entry.eventId, {
      startDate: new Date(start),
      endDate: new Date(allDay ? start + 24 * 60 * 60 * 1000 : Math.max(end, start + 60 * 60 * 1000)),
      allDay,
    });

    tracked[match.id] = { ...entry, date: match.date ?? entry.date };
    await writeTracked(tracked);
  } catch {
    // Stumm
  }
}
