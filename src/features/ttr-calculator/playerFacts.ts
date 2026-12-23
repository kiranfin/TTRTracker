import { ttApi, type PlayerLookup } from '@/src/api/tttracker';
import { hasLastYearNoGame, normalizeClubPlayers } from '@/src/features/club-details/utils';
import { getEventWinLoss } from '@/src/features/player-details/utils';
import { getMeClub } from '@/src/storage/meClub';
import { getMePlayerName, getMePlayerNuid } from '@/src/storage/mePlayer';
import type { NormalizedTtrHistoryEvent } from '@/src/types/tttracker';
import { normalizePlayerTtrHistory } from '@/src/utils/normalizers';
import { parseDateValue } from '@/src/utils/dates';
import { COMEBACK_PAUSE_DAYS } from '@/src/utils/ttrFactor';

// What the computation of the change constant needs to know about a player, as far as it can be loaded.
// Missing values stay null, then there is no surcharge for them.
export type PlayerFacts = {
  gamesTotal: number | null;
  inactiveOverYear: boolean;
  gamesSinceReturn: number | null;
};

export type LoadedPlayer = {
  nuid: string;
  ttr: number | null;
  facts: PlayerFacts | null;
};

const DAY_MS = 24 * 60 * 60 * 1000;

function eventSingles(event: NormalizedTtrHistoryEvent) {
  const { won, lost } = getEventWinLoss(event);

  if (won + lost > 0) return won + lost;

  return typeof event.matchCount === 'number' && Number.isFinite(event.matchCount) ? event.matchCount : event.matches.length;
}

/**
 * From the history (only with a myTischtennis connection): singles in total, break of over 365 days between
 * two events and the singles since the return. Without entries there is no statement.
 */
export function factsFromHistory(events: NormalizedTtrHistoryEvent[], today = new Date()): PlayerFacts | null {
  const dated = events
    .map((event) => ({ date: parseDateValue(event.date), games: eventSingles(event) }))
    .filter((event): event is { date: Date; games: number } => event.date !== undefined)
    .sort((a, b) => a.date.getTime() - b.date.getTime());

  if (dated.length === 0) return null;

  let gamesTotal = 0;
  let sinceReturn: number | null = null;

  dated.forEach((event, index) => {
    if (index > 0 && event.date.getTime() - dated[index - 1].date.getTime() > COMEBACK_PAUSE_DAYS * DAY_MS) {
      sinceReturn = 0;
    }

    gamesTotal += event.games;
    if (sinceReturn !== null) sinceReturn += event.games;
  });

  const last = dated[dated.length - 1].date;
  const inactiveOverYear = today.getTime() - last.getTime() > COMEBACK_PAUSE_DAYS * DAY_MS;

  return { gamesTotal, inactiveOverYear, gamesSinceReturn: inactiveOverYear ? null : sinceReturn };
}

// From the public club list: match_count is the number of rated singles (checked against real data, youths
// with few singles have small values), last_year_no_games is "yes" if there was no single in the last year.
async function factsFromClubList(
  nuid: string,
  club: { organization: string; clubNumber: string; clubName?: string },
): Promise<PlayerFacts | null> {
  try {
    const response = await ttApi.getClubPlayers(club.organization, club.clubNumber, club.clubName);
    const player = normalizeClubPlayers(response).find((entry) => entry.nuid === nuid);

    if (!player) return null;

    const count = player.matchCount === undefined ? NaN : Number(player.matchCount);

    return {
      gamesTotal: Number.isFinite(count) ? count : null,
      inactiveOverYear: hasLastYearNoGame(player.lastYearNoGame),
      gamesSinceReturn: null,
    };
  } catch {
    return null;
  }
}

// TTR with a myTischtennis connection, without it or on an error null.
async function loadLoginTtr(nuid: string) {
  try {
    const response = await ttApi.getPlayerTtr(nuid);
    const ttr = response.data.ttr;

    return typeof ttr === 'number' ? ttr : null;
  } catch {
    return null;
  }
}

async function loadPublicRating(nuid: string, lookup: PlayerLookup) {
  try {
    const response = await ttApi.getPlayerRating(nuid, lookup);

    return response.data;
  } catch {
    return null;
  }
}

/** Own TTR and facts. With a connection from the history, otherwise from the club list of the me-club. */
export async function loadMyPlayer(): Promise<LoadedPlayer | null> {
  const nuid = await getMePlayerNuid();

  if (!nuid) return null;

  const [club, name] = await Promise.all([getMeClub(), getMePlayerName()]);

  const [loginTtr, history] = await Promise.all([
    loadLoginTtr(nuid),
    ttApi
      .getPlayerTtrHistory(nuid)
      .then((response) => normalizePlayerTtrHistory(response))
      .catch(() => null),
  ]);

  let ttr = loginTtr ?? history?.ttr ?? null;
  let facts = history ? factsFromHistory(history.events) : null;

  if (ttr === null || facts === null) {
    const lookup = {
      organization: club?.organization,
      clubNumber: club?.clubNumber,
      clubName: club?.clubName ?? club?.title,
      name: name ?? undefined,
    };

    if (ttr === null && (club || name)) {
      ttr = (await loadPublicRating(nuid, lookup))?.rating?.value ?? null;
    }

    if (facts === null && club) {
      facts = await factsFromClubList(nuid, { organization: club.organization, clubNumber: club.clubNumber, clubName: lookup.clubName });
    }
  }

  return { nuid, ttr, facts };
}

/**
 * Opponent from the search: TTR (exact with a connection, otherwise public) and facts from the list of their
 * club.
 */
export async function loadOpponent(selection: { nuid: string; name?: string; clubName?: string }): Promise<LoadedPlayer> {
  const [loginTtr, rating] = await Promise.all([
    loadLoginTtr(selection.nuid),
    loadPublicRating(selection.nuid, { clubName: selection.clubName, name: selection.name }),
  ]);

  const club = rating?.club;

  return {
    nuid: selection.nuid,
    ttr: loginTtr ?? rating?.rating?.value ?? null,
    facts: club ? await factsFromClubList(selection.nuid, club) : null,
  };
}
