import type { AppLanguage } from '../../../i18n';
import type { EventSummary } from '../../../types/events';
import { getEventLocalDay, pad2, getLocalTimeWindow, parseEventDate } from './time';

const WEEKDAY_NAMES: Record<AppLanguage, string[]> = {
  de: ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'],
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
};

const SHORT_WEEKDAY_NAMES: Record<AppLanguage, string[]> = {
  de: ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
};

const SHORT_MONTH_NAMES: Record<AppLanguage, string[]> = {
  de: [
    'Jan', 'Feb', 'März', 'Apr', 'Mai', 'Jun',
    'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez',
  ],
  en: [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ],
};

/**
 * Compact date/time line, e.g. "Sa, 29.08.2026 · 21:30–05:00 +1". Times are
 * converted to the device's local timezone. Falls back to `rawDateText` when
 * the structured `date` is missing.
 */
export function formatEventDate(event: EventSummary, language: AppLanguage): string {
  const day = getEventLocalDay(event);

  if (!day) {
    return event.rawDateText?.trim() || '';
  }

  const shortWeekday = SHORT_WEEKDAY_NAMES[language][day.getDay()];
  const dateNumeric = language === 'de'
      ? `${pad2(day.getDate())}.${pad2(day.getMonth() + 1)}.${day.getFullYear()}`
      : `${pad2(day.getMonth() + 1)}/${pad2(day.getDate())}/${day.getFullYear()}`;
  const datePart = `${shortWeekday}, ${dateNumeric}`;

  const { start, end } = getLocalTimeWindow(event);

  let timePart = '';
  if (start && end) {
    timePart = `${start}–${end}`;
  } else if (start) {
    timePart = start;
  } else if (end) {
    timePart = `–${end}`;
  }

  return timePart ? `${datePart} · ${timePart}` : datePart;
}

/**
 * Localized weekday + long date in the device's local timezone.
 * Example (de): "Samstag, 29. August 2026". Falls back to `rawDateText`.
 */
export function formatEventDayLabel(event: EventSummary, language: AppLanguage): string {
  const day = getEventLocalDay(event);

  if (!day) {
    return event.rawDateText?.trim() || '';
  }

  const weekday = WEEKDAY_NAMES[language][day.getDay()];
  const dayOfMonth = day.getDate();
  const month = SHORT_MONTH_NAMES[language][day.getMonth()];
  const year = day.getFullYear();

  return language === 'de'
      ? `${weekday}, ${dayOfMonth}. ${month} ${year}`
      : `${weekday}, ${month} ${dayOfMonth}, ${year}`;
}

/**
 * Formats the event's time window in device-local time, e.g. "21:30 – 05:00 (+1)".
 * Returns `null` when no times are available.
 */
export function formatEventTimeRange(event: EventSummary): string | null {
  const { start, end } = getLocalTimeWindow(event);

  if (start && end) {
    return `${start} – ${end}`;
  }

  if (start) {
    return start;
  }

  if (end) {
    return `– ${end}`;
  }

  return null;
}

export type EventDayGroup = {
  key: string;
  label: string;
  events: EventSummary[];
};

/**
 * Groups events by their local calendar day, sorted ascending. Each day becomes
 * one group labelled via {@link formatEventDayLabel}; events without a parseable
 * `date` are appended as individual groups labelled by their `rawDateText`.
 */
export function groupEventsByDay(events: EventSummary[], language: AppLanguage): EventDayGroup[] {
  const dated = events.filter((event) => getEventLocalDay(event) !== null);
  const undated = events.filter((event) => getEventLocalDay(event) === null);

  const withKey = dated.map((event) => {
    const day = getEventLocalDay(event)!;
    return {
      event,
      key: `${day.getFullYear()}-${pad2(day.getMonth() + 1)}-${pad2(day.getDate())}`,
      sortValue: day.getTime(),
    };
  });

  withKey.sort((left, right) => left.sortValue - right.sortValue);

  const groups: EventDayGroup[] = [];
  const indexByKey = new Map<string, number>();

  for (const { event, key } of withKey) {
    let index = indexByKey.get(key);

    if (index === undefined) {
      index = groups.length;
      indexByKey.set(key, index);
      groups.push({ key, label: formatEventDayLabel(event, language), events: [] });
    }

    groups[index].events.push(event);
  }

  undated.forEach((event, index) => {
    groups.push({
      key: `undated-${index}`,
      label: event.rawDateText?.trim() || '',
      events: [event],
    });
  });

  return groups;
}

/**
 * Returns the events happening from today through the next `days` days
 * (inclusive), sorted by date ascending. Events without a parseable
 * `date` are skipped.
 */
export function getUpcomingEvents(events: EventSummary[], days = 3): EventSummary[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const end = new Date(today);
  end.setDate(end.getDate() + days);

  return events
      .filter((event) => {
        const eventDate = parseEventDate(event.date);
        return eventDate !== null && eventDate >= today && eventDate <= end;
      })
      .sort((left, right) => left.date.localeCompare(right.date));
}
