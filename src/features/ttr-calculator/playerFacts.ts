import { ttApi, type PlayerLookup } from '@/src/api/tttracker';
import { hasLastYearNoGame, normalizeClubPlayers } from '@/src/features/club-details/utils';
import { getEventWinLoss } from '@/src/features/player-details/utils';
import { getMeClub } from '@/src/storage/meClub';
import { getMePlayerName, getMePlayerNuid } from '@/src/storage/mePlayer';
import type { NormalizedTtrHistoryEvent } from '@/src/types/tttracker';
import { normalizePlayerTtrHistory } from '@/src/utils/normalizers';
import { parseDateValue } from '@/src/utils/dates';
import { COMEBACK_PAUSE_DAYS } from '@/src/utils/ttrFactor';

// Was die Berechnung der Änderungskonstante über einen Spieler wissen muss, soweit es sich laden lässt.
// Fehlende Werte bleiben null, dann gibt es dafür keinen Zuschlag.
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
 * Aus dem Verlauf (nur mit myTischtennis Verbindung): Einzel insgesamt, Pause über 365 Tage zwischen zwei Veranstaltungen
 * und die Einzel seit der Rückkehr. Ohne Einträge gibt es keine Aussage.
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

// Aus der öffentlichen Vereinsliste: match_count ist die Zahl bewerteter Einzel (an echten Daten geprüft, Jugendliche
// mit wenigen Einzeln haben kleine Werte), last_year_no_games ist "yes", wenn es im letzten Jahr kein Einzel gab.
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

// TTR mit myTischtennis Verbindung, ohne sie oder bei einem Fehler null.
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

/** Eigener TTR und Fakten. Mit Verbindung aus dem Verlauf, sonst aus der Vereinsliste des Ich-Vereins. */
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

/** Gegner aus der Suche: TTR (mit Verbindung genau, sonst öffentlich) und Fakten aus der Liste seines Vereins. */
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
