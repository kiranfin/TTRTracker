// More dots do not fit into the narrow players cell, a larger squad still shows its number above.
export const MAX_PLAYER_DOTS = 8;

export type TeamStatInput = {
    players: number;
    played: number;
    open: number;
    pointsWon: number;
    pointsLost: number;
};

export type TeamStatBars = {
    // One dot per player, capped at MAX_PLAYER_DOTS
    playerDots: number;
    // Share of the season's matches already played, 0 to 1
    seasonFraction: number;
    // Share of won single games, 0 to 1
    recordFraction: number;
};

function share(part: number, total: number) {
    return total > 0 ? Math.min(1, Math.max(0, part / total)) : 0;
}

/** The mini bars under the team figures: player dots, season progress and won share of the record. */
export function buildTeamStatBars({ players, played, open, pointsWon, pointsLost }: TeamStatInput): TeamStatBars {
    return {
        playerDots: Math.min(Math.max(players, 0), MAX_PLAYER_DOTS),
        seasonFraction: share(played, played + open),
        recordFraction: share(pointsWon, pointsWon + pointsLost),
    };
}
