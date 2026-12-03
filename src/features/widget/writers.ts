import { ttApi } from '@/src/api/tttracker';
import { isSimId, SIM_AWAY_TEAM, SIM_HOME_TEAM } from '@/src/features/live-follow/simulator';
import type { HomeClubMatch } from '@/src/features/home/types';
import { getNotificationSettings } from '@/src/storage/notifications';
import type { MeClub } from '@/src/storage/meClub';
import type { ClubTeam, NormalizedPlayerTtrHistory } from '@/src/types/tttracker';
import { getCurrentSeason } from '@/src/utils/dates';
import { normalizeTable, normalizeTeams } from '@/src/utils/normalizers';
import { publishWidgetData } from './index';
import {
  buildMePatch,
  getNextMatchEndMs,
  LIVE_MATCH_KEYS,
  pickNextMatches,
  readWidgetSnapshot,
  type WidgetGameLine,
  type WidgetGameState,
  type WidgetNextMatch,
  type WidgetSnapshot,
} from './snapshot';

// So viele nächste Spiele hält der Stand (das große Widget zeigt eins groß und drei als Liste)
const NEXT_MATCH_COUNT = 4;

// Die Stellen, an denen die App Werte für die Widgets meldet. Alle ohne eigenen Abruf: sie geben weiter, was die
// Startseite, die Checks und der Hintergrundtask ohnehin geladen haben.

// Kein Spieler gewählt: die Werte des Spielers verschwinden aus dem Widget.
const CLEARED_ME: Partial<WidgetSnapshot> = {
  nuid: undefined,
  name: undefined,
  ttr: undefined,
  qttr: undefined,
  maxTtr: undefined,
  winRate: undefined,
  delta30: undefined,
  season: undefined,
  series: [],
  recent: [],
  source: undefined,
  needsLogin: false,
  meAt: undefined,
};

/** Werte des Spielers. `asOf` ist der Zeitpunkt des Stands, bei einem gespeicherten Stand also nicht jetzt. */
export function publishMe(
  history: NormalizedPlayerTtrHistory,
  apiData: Record<string, unknown> | null,
  options: { source: 'history' | 'public'; asOf?: number },
) {
  return publishWidgetData(buildMePatch(history, apiData, { source: options.source, asOf: options.asOf ?? Date.now() }));
}

/**
 * Nur der öffentliche Wert (keine Verbindung zu myTischtennis). Hatte das Widget schon Werte aus dem Verlauf, bleiben
 * sie als letzter Stand stehen und das Widget bittet, myTischtennis neu zu verbinden. Sonst zeigt es den öffentlichen Wert.
 */
export async function publishPublicRating(history: NormalizedPlayerTtrHistory, asOf?: number) {
  const current = await readWidgetSnapshot();

  if (current.source === 'history' && current.ttr !== undefined && current.nuid === history.nuid) {
    await publishNeedsLogin();

    return;
  }

  await publishMe(history, null, { source: 'public', asOf });
}

export function publishNoPlayer() {
  return publishWidgetData(CLEARED_ME);
}

/** Die Verbindung zu myTischtennis ist abgelaufen: die letzten Werte bleiben, das Widget weist darauf hin. */
export function publishNeedsLogin() {
  return publishWidgetData({ needsLogin: true });
}

function normalizeName(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

function toRank(value: string | undefined) {
  const rank = Number.parseInt(value ?? '', 10);

  return Number.isFinite(rank) && rank > 0 ? rank : undefined;
}

/**
 * Tabellenplätze ohne Abruf: der eigene aus der Mannschaftsliste des Vereins (steht dort schon), der des Gegners nur,
 * wenn seine Tabelle schon auf dem Gerät liegt. Was fehlt, bleibt weg, das Widget lässt den Platz dann aus.
 */
async function addRanks(list: WidgetNextMatch[], matches: HomeClubMatch[], club: Pick<MeClub, 'organization' | 'clubNumber'>) {
  let teams: ClubTeam[] = [];

  try {
    const response = await ttApi.peekClubTeams(club.organization, club.clubNumber);

    teams = response ? normalizeTeams(response) : [];
  } catch {
    return list;
  }

  if (teams.length === 0) return list;

  return Promise.all(
    list.map(async (item) => {
      const source = matches.find((match) => match.id === item.meetingId);

      if (!source) return item;

      const ownTeam = teams.find(
        (team) =>
          (team.teamId && (team.teamId === source.homeTeamId || team.teamId === source.awayTeamId)) ||
          normalizeName(team.teamName) === normalizeName(source.homeTeam) ||
          normalizeName(team.teamName) === normalizeName(source.awayTeam),
      );

      if (!ownTeam) return item;

      const ownIsHome = ownTeam.teamId
        ? ownTeam.teamId === source.homeTeamId
        : normalizeName(ownTeam.teamName) === normalizeName(source.homeTeam);
      const ownRank = toRank(ownTeam.tableRank);
      const otherTeamId = ownIsHome ? source.awayTeamId : source.homeTeamId;
      const otherName = ownIsHome ? source.awayTeam : source.homeTeam;
      let otherRank: number | undefined;

      if (ownTeam.association && ownTeam.groupId) {
        try {
          const table = await ttApi.peekLeagueTable(
            ownTeam.association,
            ownTeam.season || getCurrentSeason(),
            ownTeam.groupId,
            ownTeam.leagueSlug ?? 'x',
            'gesamt',
          );
          const row = table
            ? normalizeTable(table).find((entry) => (otherTeamId && entry.id === otherTeamId) || normalizeName(entry.teamName) === normalizeName(otherName))
            : undefined;

          otherRank = toRank(row?.position);
        } catch {
          // Ohne gespeicherte Tabelle bleibt der Platz des Gegners weg.
        }
      }

      return {
        ...item,
        homeRank: ownIsHome ? ownRank : otherRank,
        awayRank: ownIsHome ? otherRank : ownRank,
      };
    }),
  );
}

/** Nächste Spiele aus dem Vereinsspielplan (berücksichtigt die in den Einstellungen gewählten Mannschaften). */
export async function publishNextMatch(matches: HomeClubMatch[], club: Pick<MeClub, 'organization' | 'clubNumber'> | null) {
  const settings = await getNotificationSettings();

  const picked = pickNextMatches(matches, settings.teamIds, club?.clubNumber, NEXT_MATCH_COUNT);
  const ranked = club ? await addRanks(picked, matches, club) : picked;

  await publishWidgetData((current) => {
    const previous = current.nextMatch;

    // Der Spielplan kennt den Live Stand nicht: derselbe Eintrag behält ihn, bis der nächste Abruf des Verfolgens kommt.
    const list = ranked.map((item, index) => {
      if (index !== 0 || !previous?.meetingId || previous.meetingId !== item.meetingId || !previous.score) return item;

      const kept = Object.fromEntries(LIVE_MATCH_KEYS.filter((key) => previous[key] !== undefined).map((key) => [key, previous[key]]));

      return { ...item, ...kept, status: 'live' as const };
    });

    // Ein beendetes Spiel bleibt bis zum nächsten Morgen vorn stehen, auch wenn der Spielplan es nicht mehr als kommend führt.
    const keepFinished =
      previous?.finished &&
      previous.score !== undefined &&
      !list.some((item) => item.meetingId === previous.meetingId) &&
      (getNextMatchEndMs(previous) ?? 0) > Date.now();
    const result = keepFinished ? [previous, ...list].slice(0, NEXT_MATCH_COUNT) : list;

    return { hasClub: true, nextMatch: result[0] ?? null, nextMatches: result, matchAt: Date.now() };
  });
}

export type FollowScoreUpdate = {
  score?: string;
  at?: number;
  finished?: boolean;
  started?: boolean;
  // Segmente, laufendes Spiel, letzte Spiele und Ausgang, aus dem Stand der Begegnung
  games?: WidgetGameState[];
  currentGame?: WidgetGameLine;
  lastGames?: WidgetGameLine[];
  outcome?: 'win' | 'loss' | 'draw';
};

/**
 * Live Stand der verfolgten Begegnung ins Widget "Nächstes Spiel", wenn es diese Begegnung zeigt. `score` ist "5:3",
 * undefined nimmt den Stand wieder heraus (Verfolgen beendet, aber nicht zu Ende gespielt).
 */
export function publishFollowScore(meetingId: string, update: FollowScoreUpdate) {
  return publishWidgetData((current) => {
    // Die Simulation hat ihren eigenen Eintrag und berührt nie das echte nächste Spiel.
    if (isSimId(meetingId)) {
      const sim = current.simMatch?.meetingId === meetingId ? current.simMatch : buildSimMatch(meetingId);
      const next = applyFollowScore(sim, update);

      // Ohne Stand und ohne Endstand gibt es nichts anzuzeigen
      return next ? { simMatch: next.score === undefined ? undefined : next } : null;
    }

    const match = current.nextMatch;

    if (!match || match.meetingId !== meetingId) return null;

    const next = applyFollowScore(match, update);

    if (!next) return null;

    // Der erste Eintrag der Liste ist derselbe wie nextMatch und muss gleich bleiben.
    return {
      nextMatch: next,
      nextMatches: current.nextMatches ? [next, ...current.nextMatches.slice(1)] : current.nextMatches,
    };
  });
}

/** Der Eintrag mit dem neuen Live Stand, null wenn sich nichts ändert. */
function applyFollowScore(match: WidgetNextMatch, update: FollowScoreUpdate): WidgetNextMatch | null {
  if (update.score === undefined) {
    // Ein Endstand bleibt stehen, auch wenn das Verfolgen danach von selbst endet.
    if (match.finished || (match.score === undefined && match.scoreAt === undefined)) return null;

    return {
      ...match,
      score: undefined,
      scoreAt: undefined,
      games: undefined,
      currentGame: undefined,
      lastGames: undefined,
      outcome: undefined,
    };
  }

  return {
    ...match,
    // Vor dem Beginn bleibt der Eintrag "geplant", auch wenn der Bericht schon "0:0" meldet.
    status: update.started ? ('live' as const) : match.status,
    score: update.score,
    scoreAt: update.at,
    finished: update.finished ? true : undefined,
    games: update.games,
    currentGame: update.finished ? undefined : update.currentGame,
    lastGames: update.lastGames,
    outcome: update.finished ? update.outcome : undefined,
  };
}

/** Der Eintrag der Simulation: erfundene Mannschaften, eigene Seite ist das Heimteam. */
function buildSimMatch(meetingId: string): WidgetNextMatch {
  return {
    meetingId,
    home: SIM_HOME_TEAM,
    away: SIM_AWAY_TEAM,
    homeShort: 'Test Heim',
    awayShort: 'Test Gast',
    isHome: true,
    status: 'scheduled',
  };
}

export function publishNoClub() {
  return publishWidgetData({ hasClub: false, nextMatch: null, nextMatches: undefined, matchAt: undefined });
}
