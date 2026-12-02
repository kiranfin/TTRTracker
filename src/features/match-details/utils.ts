import { useI18n } from '@/src/i18n/I18nProvider';
import { buildClubLogoUrl } from '@/src/storage/clubLogos';
import type { PostalAddress } from '@/src/utils/links';
import { slugifyMyttPathSegment } from '../team-details/utils';
import type { MatchLocation, MatchPlayer, MeetingClub, MeetingDetails, MatchRow, MatchRowWithScore, RawMeetingMatch, RawPlayer } from './types';

// Verein einer Seite für das Logo. Der Verband kommt nur aus der Club URI, weil fed_nickname der Liga gehört
// und nicht dem Verein. Ohne URI gibt es lieber kein Logo als ein falsches.
export function getMeetingClub(meeting: MeetingDetails | null, side: 'home' | 'away'): MeetingClub {
  if (!meeting) return {};

  const home = side === 'home';
  const uri = (home ? meeting.team_home_club_uri : meeting.team_guest_club_uri) ?? '';
  const fromUri = uri.match(/federations\/([^/]+)\/clubs\/(\d+)/);

  return {
    organization: (home ? meeting.team_home_club_fed_nickname : meeting.team_guest_club_fed_nickname) || fromUri?.[1],
    clubNumber: fromUri?.[2] ?? (home ? meeting.team_home_club_nr : meeting.team_guest_club_nr) ?? undefined,
    logoUrl: buildClubLogoUrl(home ? meeting.home_image_url : meeting.guest_image_url),
  };
}

export function toIdString(value: unknown): string | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (typeof value === 'string' && value.trim()) return value.trim();

  return undefined;
}

// Liga der Begegnung aus dem Spielbericht. fed_nickname ist der Verband der Liga, season_nickname die Saison
// ("26/27"), den Slug der Liga leiten wir wie überall aus ihrem Namen ab.
export function getMeetingLeague(meeting: MeetingDetails | null) {
  const association = meeting?.fed_nickname?.trim() || undefined;
  const groupId = toIdString(meeting?.group_id);
  const seasonRaw = meeting?.season_nickname?.trim().replace(/--/g, '/');
  const season = seasonRaw && /^\d{2}\/\d{2}$/.test(seasonRaw) ? seasonRaw : undefined;
  const title = meeting?.group_name?.trim() || undefined;

  return {
    association,
    groupId,
    season,
    leagueTitle: title,
    leagueSlug: title ? slugifyMyttPathSegment(title) : undefined,
  };
}

export function normalizeMeetingRows(meeting: MeetingDetails | null, t: ReturnType<typeof useI18n>['t']): MatchRow[] {
  const matches = Array.isArray(meeting?.match) ? meeting.match : [];

  return matches.map((match, index) => {
    const type = match.game_type === 'double' ? 'double' : match.game_type === 'single' ? 'single' : 'other';

    const setsHome = toNumber(match.sets_home);
    const setsGuest = toNumber(match.sets_guest);
    const matchesHome = toNumber(match.matches_home);
    const matchesGuest = toNumber(match.matches_guest);

    const setScores = buildSetScores(match);

    const hasResult =
        setsHome !== undefined &&
        setsGuest !== undefined &&
        (setsHome !== 0 || setsGuest !== 0 || setScores.length > 0);

    const winner =
        matchesHome !== undefined && matchesGuest !== undefined && matchesHome !== matchesGuest
            ? matchesHome > matchesGuest
                ? 'home'
                : 'guest'
            : setsHome !== undefined && setsGuest !== undefined && setsHome !== setsGuest
                ? setsHome > setsGuest
                    ? 'home'
                    : 'guest'
                : null;

    const games = formatLabeledPair(t('match.balls'), match.games_home, match.games_guest);

    return {
      id: match.match_uuid ?? `${match.match_name ?? 'match'}-${index}`,
      name: match.match_name ?? t('match.matchNumber', { number: index + 1 }),
      type,
      homePlayers: formatSide([match.mm_player11, match.mm_player12], match.home_wo ? t('match.walkover') : t('match.home'), type === 'double'),
      awayPlayers: formatSide([match.mm_player21, match.mm_player22], match.guest_wo ? t('match.walkover') : t('match.away'), type === 'double'),
      result: hasResult ? `${setsHome}:${setsGuest}` : '-',
      sets: setScores,
      games,
      winner,
    };
  });
}

export function buildSetScores(match: RawMeetingMatch): string[] {
  const scores: string[] = [];

  for (let setNumber = 1; setNumber <= 5; setNumber += 1) {
    const home = toNumber(match[`set${setNumber}_home` as keyof RawMeetingMatch]);
    const guest = toNumber(match[`set${setNumber}_guest` as keyof RawMeetingMatch]);

    if (home === undefined || guest === undefined) continue;
    if (home === 0 && guest === 0) continue;

    scores.push(`${home}:${guest}`);
  }

  return scores;
}

// Namen einer Seite als Liste. short (Doppel): Initiale plus Nachname, damit lange Namen nicht den Partner verdrängen.
export function formatSide(players: (RawPlayer | null | undefined)[], fallback: string, short = false): MatchPlayer[] {
  const result: MatchPlayer[] = [];

  for (const player of players) {
    const name = short ? formatShortPlayer(player) : formatPlayer(player);
    if (!name) continue;

    // person_id ist die nuid der Profilroute. player_id ist die Passnummer und taugt dafür nicht.
    const personId = typeof player?.person_id === 'string' ? player.person_id.trim() : '';

    result.push({
      name,
      fullName: formatPlayer(player) ?? undefined,
      nuid: /^NU\d+$/.test(personId) ? personId : undefined,
    });
  }

  return result.length === 0 ? [{ name: fallback }] : result;
}

// "Hans-Peter Mustermann" wird zu "H. Mustermann"
export function formatShortPlayer(player: RawPlayer | null | undefined): string | null {
  if (!player) return null;

  const first = typeof player.firstname === 'string' ? player.firstname.trim() : '';
  const last = typeof player.lastname === 'string' ? player.lastname.trim() : '';

  if (!first || !last) return formatPlayer(player);

  return `${Array.from(first)[0].toUpperCase()}. ${last}`;
}

export function formatPlayer(player: RawPlayer | null | undefined): string | null {
  if (!player) return null;

  const name = [player.firstname, player.lastname]
      .map((part) => (typeof part === 'string' ? part.trim() : ''))
      .filter(Boolean)
      .join(' ');

  return name.length > 0 ? name : null;
}

export function unwrapMeetingResponse(response: unknown): MeetingDetails | null {
  const root = asRecord(response);
  if (!root) return null;

  const data = asRecord(root.data);
  const candidates = [data?.data, root.data, response];

  for (const candidate of candidates) {
    const record = asRecord(candidate);

    if (!record) continue;

    const looksLikeMeeting =
        Array.isArray(record.match) ||
        typeof record.team_home === 'string' ||
        typeof record.team_guest === 'string' ||
        record.meeting_id !== undefined;

    if (looksLikeMeeting) {
      return record as MeetingDetails;
    }
  }

  return null;
}

export function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return null;
  }

  return value as Record<string, unknown>;
}

export function getParam(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) {
    return value[0];
  }

  return value;
}

export function toNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === 'string' && value.trim().length > 0) {
    const parsed = Number(value);

    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }

  return undefined;
}

export function formatLabeledPair(label: string, home: unknown, guest: unknown): string | null {
  const homeValue = toNumber(home);
  const guestValue = toNumber(guest);

  if (homeValue === undefined || guestValue === undefined) {
    return null;
  }

  return `${label} ${homeValue}:${guestValue}`;
}

export function formatDateTime(value: string | null | undefined): string | null {
  if (!value) return null;

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date.toLocaleString('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

// Spielort der Begegnung: Text für die Pille ("Halle, Straße, PLZ Ort") und die Adresse für das Kontakt Sheet.
export function formatLocation(meeting: MeetingDetails | null): MatchLocation | null {
  const location = meeting?.location;

  if (!location) {
    return null;
  }

  const clean = (value: string | null | undefined) => (typeof value === 'string' ? value.trim() : '');

  const hall = clean(location.label);
  const street = clean(location.street);
  const zipcode = clean(location.zip);
  const city = clean(location.city);

  const address: PostalAddress = {
    name: hall || undefined,
    street: street || undefined,
    zipcode: zipcode || undefined,
    city: city || undefined,
  };

  const text = [hall, street, [zipcode, city].filter(Boolean).join(' ')].filter(Boolean).join(', ');

  return text ? { text, address } : null;
}

export function formatStatus(meeting: MeetingDetails | null, t: ReturnType<typeof useI18n>['t']): string {
  if (meeting?.live) {
    return t('status.live');
  }

  if (meeting?.is_completed || meeting?.is_meeting_complete) {
    return t('match.finalScore');
  }

  if (meeting?.results_available) {
    return t('match.result');
  }

  return t('status.scheduled');
}

export function addRunningScore(rows: MatchRow[]): MatchRowWithScore[] {
  let home = 0;
  let guest = 0;

  return rows.map((row) => {
    if (row.winner === 'home') home += 1;
    if (row.winner === 'guest') guest += 1;

    return { ...row, runningScore: `${home}:${guest}` };
  });
}
