import type { NormalizedTtrHistoryEvent } from '@/src/types/tttracker';
import { getEventWinLoss } from '../../player-details/utils';

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function getPlayerHistoryData(response: unknown) {
  if (isRecord(response) && isRecord(response.data)) {
    return response.data;
  }

  if (isRecord(response)) {
    return response;
  }

  return null;
}

export function parseOptionalNumber(value: unknown) {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : undefined;
  }

  if (typeof value !== 'string') return undefined;

  const cleaned = value.trim().replace(/[^\d,.-]/g, '');

  if (!cleaned) return undefined;

  const normalized =
      cleaned.includes(',') && cleaned.includes('.')
          ? cleaned.replace(/\./g, '').replace(',', '.')
          : cleaned.includes(',') && !cleaned.includes('.')
              ? cleaned.replace(',', '.')
              : /^\d{1,3}(\.\d{3})+$/.test(cleaned)
                  ? cleaned.replace(/\./g, '')
                  : cleaned;

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export function formatOptionalNumber(value: number | null | undefined) {
  return typeof value === 'number' && Number.isFinite(value) ? String(value) : '—';
}

export function formatSignedNumber(value: number | null | undefined) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  return value > 0 ? `+${value}` : String(value);
}

export function getEventTtr(event: NormalizedTtrHistoryEvent) {
  return event.ttrAfter ?? event.ttr;
}

// History as a number series (oldest first) for the sparkline
export function getTtrSeries(events: NormalizedTtrHistoryEvent[]) {
  return events
      .map((event) => getEventTtr(event))
      .filter((value): value is number => typeof value === 'number' && Number.isFinite(value));
}

export function getWinRatePercent(events: NormalizedTtrHistoryEvent[]) {
  let won = 0;
  let lost = 0;

  for (const event of events) {
    const result = getEventWinLoss(event);
    won += result.won;
    lost += result.lost;
  }

  return won + lost > 0 ? Math.round((won / (won + lost)) * 100) : undefined;
}
