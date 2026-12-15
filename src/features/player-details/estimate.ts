import type {
  EstimatedTtrEvent,
  NormalizedPlayerTtrHistory,
  NormalizedTtrHistoryEvent,
  NormalizedTtrHistoryMatch,
  PlayerRating,
  PlayerTtrEstimate,
} from '@/src/types/tttracker';

// The estimate causes many myTischtennis requests in the backend and is switched off there for now
// (TTR_ESTIMATE_ENABLED). As long as that holds, the public TTR from the Andro ranking stays the fallback.
export const TTR_ESTIMATE_ENABLED = false;

// Only the public value, without history.
export function publicRatingToHistory(nuid: string, rating: PlayerRating): NormalizedPlayerTtrHistory {
  return {
    nuid,
    available: false,
    ttr: rating.value,
    ttrDate: rating.asOf,
    events: [],
  };
}

function toMatch(single: EstimatedTtrEvent, index: number): NormalizedTtrHistoryMatch {
  return {
    id: `${single.meetingId}-${index}`,
    otherPlayerName: single.opponentName,
    ownSets: single.setsOwn,
    otherSets: single.setsOther,
    otherTtr: single.opponentTtr,
    setResults: [],
    raw: single,
  };
}

// The estimate exists per single, the profile view shows one entry per team match.
// So the singles of a match are combined into one entry, like in the official history.
export function estimateToHistory(estimate: PlayerTtrEstimate): NormalizedPlayerTtrHistory {
  const groups = new Map<string, EstimatedTtrEvent[]>();

  estimate.events.forEach((single) => {
    groups.set(single.meetingId, [...(groups.get(single.meetingId) ?? []), single]);
  });

  const events = [...groups.entries()].map(([meetingId, singles]): NormalizedTtrHistoryEvent => {
    const first = singles[0]!;
    const last = singles[singles.length - 1]!;
    const won = singles.filter((single) => single.won).length;

    return {
      id: meetingId,
      title: [first.teamHome, first.teamGuest].filter(Boolean).join(' - '),
      date: first.date ?? undefined,
      ttrBefore: first.ttrBefore,
      ttrAfter: last.ttrAfter,
      delta: last.ttrAfter - first.ttrBefore,
      matchCount: singles.length,
      matchesWon: String(won),
      matchesLost: String(singles.length - won),
      matches: singles.map(toMatch),
      raw: singles,
    };
  });

  return {
    nuid: estimate.nuid,
    available: events.length > 0,
    ttr: estimate.rating?.value,
    events,
  };
}
