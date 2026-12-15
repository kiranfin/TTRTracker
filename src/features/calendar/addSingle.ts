import * as Calendar from 'expo-calendar';

import type { MatchEvent } from './event';

/**
 * Adds a match via the system dialog of the calendar. The app needs no permission for this, the user picks
 * the calendar and confirms themself. `saved`: added, `canceled`: aborted, `failed`: dialog not available.
 */
export async function addMatchToCalendar(event: MatchEvent): Promise<'saved' | 'canceled' | 'failed'> {
  try {
    const result = await Calendar.createEventInCalendarAsync({
      title: event.title,
      startDate: event.startDate,
      endDate: event.endDate,
      allDay: event.allDay,
      location: event.location,
      notes: event.notes,
    });

    return result.action === 'saved' || result.action === 'done' ? 'saved' : 'canceled';
  } catch {
    return 'failed';
  }
}
