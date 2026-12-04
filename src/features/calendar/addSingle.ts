import * as Calendar from 'expo-calendar';

import type { MatchEvent } from './event';

/**
 * Trägt ein Spiel über den Systemdialog des Kalenders ein. Dafür braucht die App keine Berechtigung, der Nutzer
 * wählt Kalender und bestätigt selbst. `saved`: eingetragen, `canceled`: abgebrochen, `failed`: Dialog nicht verfügbar.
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
