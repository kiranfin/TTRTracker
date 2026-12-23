import type { PlayerTtrHistoryResponse, SharedPlayerResponse } from '@/src/types/tttracker';
import type { Freshness } from '@/src/utils/staleness';

// A snapshot someone shares with you, in the shape of the own history so the profile shows it like an
// official history. Without a grant for the history only the current TTR remains.
export function sharedToHistory(shared: SharedPlayerResponse): PlayerTtrHistoryResponse | null {
  const { nuid, history, ttr } = shared.data;

  if (history) {
    return { data: history, meta: { source: 'snapshot', fetchedAt: history.fetchedAt } };
  }

  if (ttr && ttr.ttr !== null) {
    return {
      data: {
        nuid,
        available: true,
        ttr: ttr.ttr,
        qttr: null,
        maxTtr: null,
        ttrDate: null,
        maxTtrDate: null,
        clubName: null,
        personName: null,
        events: [],
        error: null,
      },
      meta: { source: 'snapshot', fetchedAt: ttr.fetchedAt },
    };
  }

  return null;
}

// The state of a shared snapshot is no outage of myTischtennis: never mark it as "outdated".
export function sharedFreshness(shared: SharedPlayerResponse): Freshness | null {
  const since = Date.parse(String(shared.meta?.fetchedAt ?? ''));

  return Number.isFinite(since) ? { since, stale: false } : null;
}
