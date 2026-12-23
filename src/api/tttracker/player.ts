import { buildLocalComparison } from '../../features/player-compare/localCompare';
import { ApiError, apiGet } from '../client';
import { getLocalMyttCookie } from '../../storage/myttSession';
import { withMyttSession } from '../myttData';
import { myttDirect } from '../myttDirect';
import type { AndroGender, AndroPlacementResponse, AndroRankingPageResponse, ClubSearchResult, PlayerRatingResponse, PlayerSearchResult, PlayerTtrEstimateResponse, PlayerTtrHistoryResponse, PlayerTtrResponse, SharedPlayerResponse } from '../../types/tttracker';
import { normalizeList, segment } from './shared';

// How the backend finds the club of the player: directly via association and club number, or via the name.
export type PlayerLookup = {
  organization?: string;
  clubNumber?: string;
  clubName?: string;
  name?: string;
};

// Filter of the Andro ranking. The backend omits empty values (default: Germany, all, all birth years).
export type AndroRankingFilter = {
  country: 'DE' | 'all';
  gender: AndroGender;
  association: string;
  birthFrom?: number;
  birthTo?: number;
  period: 'current' | 'previous';
};

function androFilterParams(filter: AndroRankingFilter) {
  return {
    country: filter.country,
    gender: filter.gender,
    association: filter.association,
    birthFrom: filter.birthFrom,
    birthTo: filter.birthTo,
    period: filter.period,
  };
}

function ttrFromHistory(nuid: string, history: PlayerTtrHistoryResponse): PlayerTtrResponse {
  const { ttr, error } = history.data;

  return {
    data: { nuid, available: !error && ttr !== null, ttr, error: error ?? null },
    meta: history.meta,
  };
}

// One side of the comparison from the snapshot someone shares with you. null if nothing is shared.
async function loadSharedSide(nuid: string) {
  const shared = await playerApi.getSharedPlayer(nuid).catch(() => null);
  const data = shared?.data;

  if (!data || (!data.ttr && !data.history)) return null;

  const fetchedAt = Math.min(
      ...[data.ttr?.fetchedAt, data.history?.fetchedAt].map((value) => Date.parse(value ?? '')).filter(Number.isFinite),
  );

  const ttr: PlayerTtrResponse = {
    data: data.ttr ?? { nuid, available: false, ttr: data.history?.ttr ?? null, error: null },
    meta: { source: 'snapshot', fetchedAt: data.ttr?.fetchedAt },
  };

  // Without a grant for the history this part stays empty, the rest of the comparison stands.
  const history: PlayerTtrHistoryResponse = {
    data: data.history ?? {
      nuid,
      available: false,
      ttr: data.ttr?.ttr ?? null,
      qttr: null,
      maxTtr: null,
      ttrDate: null,
      maxTtrDate: null,
      clubName: null,
      personName: null,
      events: [],
      error: 'NOT_SHARED',
    },
    meta: { source: 'snapshot', fetchedAt: data.history?.fetchedAt },
  };

  return { ttr, history, fetchedAt };
}

// Comparison without an own myTischtennis connection: both sides must share with you. Head-to-head only
// exists with an own login, so it stays empty.
async function compareFromSnapshots(leftNuid: string, rightNuid: string) {
  const [left, right] = await Promise.all([loadSharedSide(leftNuid), loadSharedSide(rightNuid)]);

  if (!left || !right) {
    throw new ApiError('Für diesen Vergleich fehlt eine myTischtennis-Verbindung.', 401, 'MYTT_ACCOUNT_REQUIRED');
  }

  return {
    data: buildLocalComparison({
      leftNuid,
      rightNuid,
      leftTtr: left.ttr,
      rightTtr: right.ttr,
      leftHistory: left.history,
      rightHistory: right.history,
      headToHead: null,
    }),
    meta: { source: 'snapshot', fetchedAt: new Date(Math.min(left.fetchedAt, right.fetchedAt)).toISOString() },
  };
}

export const playerApi = {
  async searchPlayers(query: string) {
    const response = await apiGet<unknown>('/api/search/players', {
      q: query,
      page: 1,
      pagesize: 8,
    });

    return normalizeList<PlayerSearchResult>(response);
  },
  async searchClubs(query: string) {
    const response = await apiGet<unknown>('/api/search/clubs', {
      q: query,
      page: 1,
      pagesize: 8,
    });

    return normalizeList<ClubSearchResult>(response);
  },
  // Current TTR with myTischtennis login: only the device fetches it (no cookie: MYTT_ACCOUNT_REQUIRED).
  getPlayerTtr(nuid: string, options?: { maxAgeMs?: number }) {
    return withMyttSession({
      key: `ttr:${nuid}`,
      snapshot: { kind: 'ttr', nuid },
      maxAgeMs: options?.maxAgeMs,
      direct: (cookie) => myttDirect.getPlayerTtr(cookie, nuid),
    });
  },
  // Public TTR from the club list, without a myTischtennis connection.
  getPlayerRating(nuid: string, lookup: PlayerLookup, options?: { maxAgeMs?: number }) {
    return apiGet<PlayerRatingResponse>(`/api/players/${segment(nuid)}/rating`, lookup, {
      maxAgeMs: options?.maxAgeMs,
    });
  },
  // Andro ranking (Q-TTR): one page of 20 rows, at most 15 pages. The filters are part of the cache key.
  getAndroRanking(filter: AndroRankingFilter, page: number, options?: { maxAgeMs?: number }) {
    return apiGet<AndroRankingPageResponse>(
        '/api/rankings/andro',
        { ...androFilterParams(filter), page },
        { maxAgeMs: options?.maxAgeMs }
    );
  },
  // Section around the own place in the German ranking, only follows the gender filter.
  getAndroPlacement(nuid: string, lookup: PlayerLookup, gender: AndroGender, options?: { maxAgeMs?: number }) {
    return apiGet<AndroPlacementResponse>(
        '/api/rankings/andro/placement',
        { nuid, ...lookup, gender },
        { maxAgeMs: options?.maxAgeMs }
    );
  },
  // Estimated TTR and history from public match reports, without a myTischtennis connection.
  getPlayerTtrEstimate(nuid: string, lookup: PlayerLookup) {
    return apiGet<PlayerTtrEstimateResponse>(`/api/players/${segment(nuid)}/ttr-estimate`, lookup);
  },
  // History with myTischtennis login: only the device fetches it (no cookie: MYTT_ACCOUNT_REQUIRED).
  getPlayerTtrHistory(nuid: string, options?: { maxAgeMs?: number }) {
    return withMyttSession({
      key: `ttr-history:${nuid}`,
      snapshot: { kind: 'history', nuid },
      maxAgeMs: options?.maxAgeMs,
      direct: (cookie) => myttDirect.getPlayerTtrHistory(cookie, nuid),
    });
  },
  // What someone shares with you: snapshot of the owner (state, owner name), with TTR and history depending
  // on the grant.
  getSharedPlayer(nuid: string) {
    return apiGet<SharedPlayerResponse>(`/api/shared/players/${segment(nuid)}`, undefined, {
      authenticated: true,
    });
  },
  async comparePlayers(leftNuid: string, rightNuid: string) {
    // Without an own connection the snapshots that others share with you are compared (without head-to-head).
    if (!(await getLocalMyttCookie())) {
      return compareFromSnapshots(leftNuid, rightNuid);
    }

    return withMyttSession<unknown>({
      key: `compare:${leftNuid}:${rightNuid}`,
      direct: async (cookie) => {
        // The current TTR is already in the history, a separate fetch per player would be superfluous.
        const [leftHistory, rightHistory] = await Promise.all([
          myttDirect.getPlayerTtrHistory(cookie, leftNuid),
          myttDirect.getPlayerTtrHistory(cookie, rightNuid),
        ]);

        const leftTtr = ttrFromHistory(leftNuid, leftHistory);
        const rightTtr = ttrFromHistory(rightNuid, rightHistory);

        // Head-to-head is optional, an error there leaves the rest of the comparison in place.
        const headToHead = await myttDirect
            .getHeadToHead(cookie, rightNuid.replace(/^NU/i, ''))
            .catch((error) => {
              if (error instanceof ApiError && error.code === 'MYTT_AUTH_EXPIRED') throw error;

              return null;
            });

        return {
          data: buildLocalComparison({ leftNuid, rightNuid, leftTtr, rightTtr, leftHistory, rightHistory, headToHead }),
          meta: { source: 'device' },
        };
      },
    });
  },
};
