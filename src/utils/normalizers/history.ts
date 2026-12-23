import type { MeetingMatchLine, NormalizedPlayerTtrHistory, NormalizedTtrHistoryEvent, NormalizedTtrHistoryMatch, PlayerTtrHistoryResponse } from '../../types/tttracker';
import { splitLocalDateTime } from '../dates';
import { type AnyRecord, obj, firstNumber, firstString, toOptionalNumber, rowsFromResponse } from './values';

// The nuid of the opponent if myTT delivers one: first known field names, otherwise any "other..." field with
// a NU... value.
function findOtherPersonId(row: AnyRecord): string | undefined {
  const isNuid = (value: unknown): value is string => typeof value === 'string' && /^NU\d+$/.test(value.trim());

  const known = [row.other_person_id, row.other_person_nuid, row.other_nuid, row.otherPersonId, row.otherNuid].find(isNuid);
  if (known) return known.trim();

  for (const [key, value] of Object.entries(row)) {
    if (/^other/i.test(key) && isNuid(value)) return value.trim();
  }

  return undefined;
}

function normalizeHistoryMatch(match: unknown, index: number): NormalizedTtrHistoryMatch {
  const row = obj(match);

  const setResults: string[] = [];

  for (let set = 1; set <= 7; set += 1) {
    const own = firstNumber(row[`own_set${set}`]);
    const other = firstNumber(row[`other_set${set}`]);

    if (
        own !== undefined &&
        other !== undefined &&
        (own > 0 || other > 0)
    ) {
      setResults.push(`${own}:${other}`);
    }
  }

  return {
    id: firstString(row.id, row.match_id, `${index}`) ?? `${index}`,
    ownPlayerName: firstString(row.own_person_name, row.ownPlayerName),
    otherPlayerName: firstString(row.other_person_name, row.otherPlayerName),
    otherPersonId: findOtherPersonId(row),
    ownTeamName: firstString(row.own_team_name, row.ownTeamName),
    otherTeamName: firstString(row.other_team_name, row.otherTeamName),
    ownSets: firstNumber(row.own_sets, row.ownSets),
    otherSets: firstNumber(row.other_sets, row.otherSets),
    otherTtr: firstNumber(row.other_ttr, row.otherTtr),
    ownPoints: firstNumber(row.own_points, row.ownPoints),
    otherPoints: firstNumber(row.other_points, row.otherPoints),
    expectedResult: firstString(row.expected_result, row.expectedResult),
    scheduled: firstString(row.scheduled),
    setResults,
    raw: match,
  };
}

function normalizeTtrHistoryEvent(event: unknown, index: number): NormalizedTtrHistoryEvent {
  const row = obj(event);

  const rawTitle =
      firstString(
          row.event_name,
          row.eventName,
          row.name,
          row.title,
          row.competition,
          row.tournament,
          row.league_name,
          row.group_name
      ) ?? `Eintrag ${index + 1}`;

  const [rawLeagueName, rawMeetingLabel] = rawTitle.includes('|')
      ? rawTitle.split('|').map((part) => part.trim())
      : [rawTitle, undefined];

  const dateTime = firstString(
      row.event_date_time,
      row.eventDateTime,
      row.date_time,
      row.date,
      row.event_date,
      row.eventDate,
      row.ttr_date,
      row.created_at,
      row.updated_at
  );

  const eventDate = splitLocalDateTime(dateTime);
  const ttrBefore = firstNumber(row.ttr_before, row.ttrBefore);
  const ttrAfter = firstNumber(row.ttr_after, row.ttrAfter);
  const delta =
      firstNumber(row.ttr_delta, row.delta, row.change, row.diff) ??
      (ttrBefore !== undefined && ttrAfter !== undefined ? ttrAfter - ttrBefore : undefined);

  const matches = Array.isArray(row.match)
      ? row.match.map(normalizeHistoryMatch)
      : [];

  return {
    id: firstString(row.event_id, row.id, row.match_id, `${index}`) ?? `${index}`,
    title: rawTitle,
    leagueName: rawLeagueName,
    meetingLabel: rawMeetingLabel,
    date: eventDate.date,
    time: eventDate.time,
    type: firstString(row.type),
    ttr: ttrAfter,
    ttrBefore,
    ttrAfter,
    qttr: firstNumber(row.qttr, row.vq_ttr, row.q_ttr),
    delta,
    matchCount: firstNumber(row.match_count, row.matchCount),
    matchesWon: firstString(row.matches_won, row.won, row.wins),
    matchesLost: firstString(row.matches_lost, row.lost, row.losses),
    matches,
    raw: event,
  };
}

function getEventSortKey(event: NormalizedTtrHistoryEvent) {
  return /^\d{4}-\d{2}-\d{2}$/.test(event.date ?? '') ? `${event.date} ${event.time ?? '00:00'}` : '0000-00-00';
}

export function normalizePlayerTtrHistory(response: PlayerTtrHistoryResponse): NormalizedPlayerTtrHistory {
  const data = response.data;

  const events = Array.isArray(data.events)
      ? data.events
          .map(normalizeTtrHistoryEvent)
          // Sort with the time, otherwise several events on the same day are in random order
          .sort((a, b) => getEventSortKey(a).localeCompare(getEventSortKey(b)))
      : [];

  return {
    nuid: data.nuid,
    available: data.available,
    ttr: toOptionalNumber(data.ttr),
    qttr: toOptionalNumber(data.qttr),
    maxTtr: toOptionalNumber(data.maxTtr),
    ttrDate: data.ttrDate ?? undefined,
    maxTtrDate: data.maxTtrDate ?? undefined,
    clubName: data.clubName ?? undefined,
    personName: data.personName ?? undefined,
    events,
  };
}

export function normalizeMeetingLines(response: unknown): MeetingMatchLine[] {
  return rowsFromResponse(response).map((item, index) => {
    const line = obj(item);

    return {
      id: firstString(line.id, line.match_id, `${index}`) ?? `${index}`,
      type: String(firstString(line.type, line.match_type, 'other')).includes('double') ? 'double' : 'single',
      homePlayer: firstString(line.home_player, line.homePlayer, line.player_home, line.home) ?? 'Heim',
      awayPlayer: firstString(line.away_player, line.awayPlayer, line.player_away, line.away) ?? 'Gast',
      result: firstString(line.result, line.score, line.matches, '-') ?? '-',
      sets: Array.isArray(line.sets) ? line.sets.map(String) : [],
    };
  });
}
