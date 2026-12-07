import type { MeetingDetails, RawPlayer } from '@/src/features/match-details/types';
import { asRecord, toNumber, unwrapMeetingResponse } from '@/src/features/match-details/utils';
import type { MeetingScore, MeetingScoreGame, MeetingScoreMeta, MeetingScoreResponse } from '@/src/types/tttracker';

// Was die Spielplan Listen von einer Begegnung brauchen, um sie live anzuzeigen.
export type LiveMatchLike = {
  id?: string;
  date?: string;
  time?: string;
  status: string;
  homeScore?: string;
  awayScore?: string;
};

export type LiveOverlay = {
  status: 'live' | 'completed';
  homeScore?: string;
  awayScore?: string;
};

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;

// Ab wann vor dem Beginn und wie lange danach eine Begegnung als möglicherweise laufend gilt.
// Ein Mannschaftskampf dauert selten länger als 5 Stunden, der Rest ist Puffer für späte Eingaben.
export const BEFORE_START_MS = 15 * MINUTE_MS;
// "Live verfolgen" gibt es ab dieser Zeit vor dem Beginn (Spielseite, Widget, Erinnerung).
export const FOLLOW_BEFORE_START_MS = HOUR_MS;
const AFTER_START_MS = 8 * HOUR_MS;
// Hat eine Begegnung nach dem Beginn noch keinen Stand (Spielplan sagt "geplant", der Bericht ist leer), wird nur
// kurz weiter nachgesehen. Sie ist dann vermutlich verschoben oder fällt aus.
export const NO_SCORE_AFTER_START_MS = 90 * MINUTE_MS;
// Ohne Uhrzeit gilt der ganze Tag.
const DAY_MS = 24 * HOUR_MS;

/** Beginn der Begegnung in lokaler Zeit (Datum "2026-10-26", Uhrzeit "20:00"), null ohne Datum. */
export function getMatchStartMs(match: Pick<LiveMatchLike, 'date' | 'time'>): number | null {
  const date = match.date?.match(/^(\d{4})-(\d{2})-(\d{2})/);

  if (!date) return null;

  const time = match.time?.match(/^(\d{1,2}):(\d{2})/);

  return new Date(
      Number(date[1]),
      Number(date[2]) - 1,
      Number(date[3]),
      time ? Number(time[1]) : 0,
      time ? Number(time[2]) : 0,
  ).getTime();
}

/** Ende des Zeitraums, in dem nach dem Beginn noch nachgefragt wird: mit Stand lange, ohne Stand nur kurz. */
export function getPollWindowEnd(startMs: number, hasStarted: boolean) {
  return startMs + (hasStarted ? AFTER_START_MS : NO_SCORE_AFTER_START_MS);
}

/** Hat die Begegnung schon einen Stand (läuft laut Spielplan oder Spielbericht)? */
function hasScore(match: LiveMatchLike) {
  return match.status === 'live';
}

/** Zeitraum, in dem sich nachfragen lohnt: kurz vor Beginn bis einige Stunden danach. */
function isInLiveWindow(match: LiveMatchLike, now: number) {
  const start = getMatchStartMs(match);

  if (start === null) return false;

  const end = match.time ? getPollWindowEnd(start, hasScore(match)) : start + DAY_MS;

  return now >= start - BEFORE_START_MS && now <= end;
}

/** Kann diese Begegnung gerade laufen? Dann lohnt sich ein Blick in den Spielbericht. */
export function isLiveCandidate(match: LiveMatchLike, now: number) {
  if (!match.id) return false;
  if (match.status !== 'live' && match.status !== 'scheduled') return false;

  return isInLiveWindow(match, now);
}

/**
 * Ob in dieser Liste überhaupt etwas anstehen könnte (innerhalb des nächsten Tages bis zum Ende des Zeitraums nach
 * dem Beginn). Grob geprüft, damit Screens mit lauter vergangenen oder weit entfernten Spielen nie zu pollen anfangen.
 * Die Liste sollte den Live Stand schon enthalten (applyOverlay), weil er das Fenster verlängert.
 */
export function mayHaveLiveMatches(matches: LiveMatchLike[], now: number) {
  return matches.some((match) => {
    if (!match.id || (match.status !== 'live' && match.status !== 'scheduled')) return false;

    const start = getMatchStartMs(match);

    if (start === null || start - now > DAY_MS) return false;

    return now <= (match.time ? getPollWindowEnd(start, hasScore(match)) : start + DAY_MS);
  });
}

/**
 * Laufende zuerst, danach die mit dem nächsten Beginn. Begrenzt, weil jede Begegnung eine eigene Abfrage ist
 * und myTischtennis nur ein Kontingent pro halbe Stunde erlaubt.
 */
export function pickLiveCandidates<T extends LiveMatchLike>(matches: T[], now: number, limit: number) {
  const seen = new Set<string>();

  return matches
      .filter((match) => {
        if (!isLiveCandidate(match, now) || seen.has(match.id!)) return false;

        seen.add(match.id!);

        return true;
      })
      .sort((left, right) => {
        const leftLive = left.status === 'live' ? 0 : 1;
        const rightLive = right.status === 'live' ? 0 : 1;

        if (leftLive !== rightLive) return leftLive - rightLive;

        return Math.abs((getMatchStartMs(left) ?? now) - now) - Math.abs((getMatchStartMs(right) ?? now) - now);
      })
      .slice(0, limit);
}

// 0:0 ist der Platzhalter einer noch nicht begonnenen Begegnung (wie in der Detailseite).
function toOverlay(state: { live: boolean; completed: boolean; home?: number; guest?: number }): LiveOverlay | null {
  const { home, guest } = state;
  const hasScore = home !== undefined && guest !== undefined;
  const started = state.live || (hasScore && home + guest > 0);

  if (!state.completed && !started) return null;

  return {
    status: state.completed ? 'completed' : 'live',
    homeScore: hasScore ? String(home) : undefined,
    awayScore: hasScore ? String(guest) : undefined,
  };
}

/** Stand aus dem Spielbericht, null wenn die Begegnung noch nicht begonnen hat (dann bleibt der Spielplan maßgeblich). */
export function meetingToOverlay(meeting: MeetingDetails): LiveOverlay | null {
  return toOverlay({
    live: Boolean(meeting.live),
    completed: Boolean(meeting.is_completed || meeting.is_meeting_complete),
    home: toNumber(meeting.matches_home),
    guest: toNumber(meeting.matches_guest),
  });
}

/** Wie meetingToOverlay, aber aus dem schlanken Spielstand des Backends. */
export function scoreToOverlay(score: MeetingScore | null | undefined): LiveOverlay | null {
  if (!score) return null;

  return toOverlay({
    live: score.live,
    completed: Boolean(score.is_completed || score.is_meeting_complete),
    home: score.matches_home ?? undefined,
    guest: score.matches_guest ?? undefined,
  });
}

export function responseToOverlay(response: unknown): LiveOverlay | null {
  const meeting = unwrapMeetingResponse(response);

  return meeting ? meetingToOverlay(meeting) : null;
}

// Ein Spiel gilt nach drei gewonnenen Sätzen als entschieden, wenn myTischtennis keinen Sieg einträgt (wie im Backend).
const SETS_TO_WIN = 3;

function lastNames(...players: (RawPlayer | null | undefined)[]) {
  return players.flatMap((player) => {
    const lastname = asRecord(player)?.lastname;

    return typeof lastname === 'string' && lastname.trim() ? [lastname.trim()] : [];
  });
}

function gameWinner(
    pointsHome: number | undefined,
    pointsGuest: number | undefined,
    home: number | undefined,
    guest: number | undefined,
): 'home' | 'guest' | null {
  if (pointsHome !== undefined && pointsGuest !== undefined && pointsHome !== pointsGuest) {
    return pointsHome > pointsGuest ? 'home' : 'guest';
  }

  if (home !== undefined && guest !== undefined && home !== guest) {
    if (home >= SETS_TO_WIN) return 'home';
    if (guest >= SETS_TO_WIN) return 'guest';
  }

  return null;
}

function textOrNull(value: unknown) {
  if (typeof value === 'string') return value.trim() || null;

  return typeof value === 'number' ? String(value) : null;
}

/**
 * Bringt den vollen Spielbericht in die Form des schlanken Spielstands (für ein Backend ohne /score).
 * Gleiche Regeln wie im Backend, damit beide Wege dasselbe Ergebnis liefern.
 */
export function liveToScore(response: unknown): MeetingScoreResponse {
  const meeting = unwrapMeetingResponse(response);
  const meta = asRecord(asRecord(response)?.meta) as MeetingScoreMeta | null;

  if (!meeting) return { data: null, meta: meta ?? undefined };

  const games = (meeting.match ?? []).map((game): MeetingScoreGame => {
    const home = toNumber(game.sets_home);
    const guest = toNumber(game.sets_guest);

    return {
      name: textOrNull(game.match_name),
      type: textOrNull(game.game_type),
      home: home ?? null,
      guest: guest ?? null,
      winner: gameWinner(toNumber(game.matches_home), toNumber(game.matches_guest), home, guest),
      home_players: lastNames(game.mm_player11, game.mm_player12),
      guest_players: lastNames(game.mm_player21, game.mm_player22),
    };
  });

  return {
    data: {
      live: meeting.live === true,
      is_completed: meeting.is_completed === true,
      is_meeting_complete: meeting.is_meeting_complete === true,
      scheduled: textOrNull(meeting.scheduled),
      start_date: textOrNull(meeting.start_date),
      team_home: textOrNull(meeting.team_home),
      team_guest: textOrNull(meeting.team_guest),
      team_home_id: textOrNull(meeting.team_home_id),
      team_guest_id: textOrNull(meeting.team_guest_id),
      matches_home: toNumber(meeting.matches_home) ?? null,
      matches_guest: toNumber(meeting.matches_guest) ?? null,
      sets_home: toNumber(meeting.sets_home) ?? null,
      sets_guest: toNumber(meeting.sets_guest) ?? null,
      games,
      gamesTotal: games.length,
    },
    meta: meta ?? undefined,
  };
}

// Frühestens nach so langer Zeit wieder fragen, auch wenn der Stand laut Backend gleich abläuft.
export const MIN_LIVE_POLL_MS = 15 * 1000;
// Spätestens dann wieder nachsehen, auch bei einem Stand, der noch lange frisch ist (z. B. vor dem Beginn).
export const MAX_LIVE_POLL_MS = 120 * 1000;
// Ohne verwertbare Angaben vom Backend und nach einem alten Stand ("stale").
export const DEFAULT_LIVE_POLL_MS = 30 * 1000;
// Kleiner Puffer nach dem Ablauf, damit das Backend dann sicher neu lädt statt noch den alten Stand zu liefern.
const POLL_BUFFER_MS = 3 * 1000;
// Mindestens so alt muss ein Stand auf dem Gerät sein, damit ein geplanter Abruf wirklich beim Backend nachfragt.
// Der Zeitpunkt ist schon nach dem Ablauf berechnet, das Alter auf dem Gerät (ab dem Speichern) ist ein anderes.
export const LIVE_REFETCH_AGE_MS = 5 * 1000;

// Laufende Begegnungen, die jemand verfolgt oder offen hat, fragt das Handy selbst bei myTischtennis (myttLive). Das
// Kontingent gilt pro IP (360 pro 30 Minuten) und wird mit der übrigen App geteilt: eine Begegnung alle 20 Sekunden
// (90 Abrufe), mehrere zusammen höchstens etwa 120. Wird das Kontingent knapp, nur noch jede Minute.
const DEVICE_LIVE_POLL_MS = 20 * 1000;
const DEVICE_LIVE_POLL_PER_MEETING_MS = 15 * 1000;
const LOW_QUOTA = 120;
const LOW_QUOTA_POLL_MS = 60 * 1000;

/** Abstand zwischen zwei direkten Abrufen einer Begegnung, bei `meetings` gleichzeitig abgefragten Begegnungen. */
export function deviceLivePollDelay(meetings: number, quotaRemaining: number | null) {
  if (quotaRemaining !== null && quotaRemaining < LOW_QUOTA) return LOW_QUOTA_POLL_MS;

  return Math.max(DEVICE_LIVE_POLL_MS, Math.max(1, meetings) * DEVICE_LIVE_POLL_PER_MEETING_MS);
}

function toMs(value: unknown) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string') return null;

  const parsed = Date.parse(value);

  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Wann der nächste Abruf eines laufenden Spiels sinnvoll ist: kurz nachdem das Backend den Stand neu laden darf
 * (fetchedAt + cacheTtlMs + Puffer), zwischen 15 und 120 Sekunden. Vorher käme nur derselbe Stand zurück. Nach einem
 * alten Stand ("stale", das Backend kam nicht an myTischtennis) und ohne Angaben: 30 Sekunden.
 */
export function nextLivePollDelay(meta: MeetingScoreMeta | null | undefined, now: number) {
  const fetchedAt = toMs(meta?.fetchedAt);
  const ttl = meta?.cacheTtlMs;

  if (meta?.source === 'stale' || fetchedAt === null || typeof ttl !== 'number' || !Number.isFinite(ttl) || ttl <= 0) {
    return DEFAULT_LIVE_POLL_MS;
  }

  return Math.min(MAX_LIVE_POLL_MS, Math.max(MIN_LIVE_POLL_MS, fetchedAt + ttl + POLL_BUFFER_MS - now));
}

export function isSameOverlay(left?: LiveOverlay, right?: LiveOverlay) {
  return left?.status === right?.status && left?.homeScore === right?.homeScore && left?.awayScore === right?.awayScore;
}

/** Legt den Live Stand über einen Spielplan Eintrag. Beendete und freie Begegnungen bleiben unverändert. */
export function applyOverlay<T extends LiveMatchLike>(match: T, overlay: LiveOverlay | undefined): T {
  if (!overlay || (match.status !== 'scheduled' && match.status !== 'live')) return match;

  return {
    ...match,
    status: overlay.status,
    homeScore: overlay.homeScore ?? match.homeScore,
    awayScore: overlay.awayScore ?? match.awayScore,
  };
}
