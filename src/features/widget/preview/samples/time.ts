export const MINUTE_MS = 60 * 1000;

export const HOUR_MS = 60 * MINUTE_MS;

export const DAY_MS = 24 * HOUR_MS;

function pad(value: number) {
  return String(value).padStart(2, '0');
}

export function dateOf(ms: number) {
  const date = new Date(ms);

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function timeOf(ms: number) {
  const date = new Date(ms);

  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
