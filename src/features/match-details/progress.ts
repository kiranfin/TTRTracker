import type { MatchRow } from './types';

export type MatchRowState = 'done' | 'running' | 'open';

export type MatchProgress = {
  played: number;
  running: number;
  total: number;
};

/**
 * State of one single or double match. A match with a winner is done. In a live meeting, a match with sets but
 * no winner yet is running. Everything else has not started.
 */
export function getRowState(row: MatchRow, live: boolean): MatchRowState {
  if (row.winner) return 'done';

  const hasScore = row.sets.length > 0 || row.result !== '-';

  if (!hasScore) return 'open';

  return live ? 'running' : 'done';
}

/** How many matches of the meeting are played and running, for the line under the scoreboard. */
export function getMatchProgress(rows: MatchRow[], live: boolean): MatchProgress {
  const states = rows.map((row) => getRowState(row, live));

  return {
    played: states.filter((state) => state === 'done').length,
    running: states.filter((state) => state === 'running').length,
    total: rows.length,
  };
}

/** One square of the meeting timeline: who won the match, or that it is still running or open. */
export type MatchTimelineCell = 'home' | 'guest' | 'running' | 'open';

/** The matches in the order they are played (doubles first), as squares for the timeline on the scoreboard. */
export function getMatchTimeline(rows: MatchRow[], live: boolean): MatchTimelineCell[] {
  return rows.map((row) => {
    if (row.winner) return row.winner;

    return getRowState(row, live) === 'running' ? 'running' : 'open';
  });
}
