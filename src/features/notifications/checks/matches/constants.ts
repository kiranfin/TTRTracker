// How old the club schedule may be. The backend keeps it for up to 12 hours anyway.
export const SCHEDULE_MAX_AGE_MS = 6 * 60 * 60 * 1000;

export const REMINDER_HORIZON_DAYS = 14;

// iOS allows 64 scheduled notifications, enough room stays free (several times per match count individually).
export const MAX_REMINDERS = 40;

export const MAX_MOVED_PER_RUN = 5;

export const MAX_RESULTS_PER_RUN = 5;

// How many leagues of the favorite teams a run queries at most.
export const MAX_FAVORITE_LEAGUES = 5;

// Only matches of the last few days qualify for the final result.
export const RESULT_WINDOW_DAYS = 2;

export const MAX_NOTIFIED_RESULTS = 200;

export const HOUR_MS = 60 * 60 * 1000;

export const REMINDER_ID_PREFIX = 'reminder-';
