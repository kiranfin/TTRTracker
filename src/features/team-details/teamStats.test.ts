import { buildTeamStatBars, MAX_PLAYER_DOTS } from './teamStats';

describe('buildTeamStatBars', () => {
    it('computes season progress and the won share of the record', () => {
        expect(buildTeamStatBars({ players: 6, played: 8, open: 10, pointsWon: 58, pointsLost: 38 })).toEqual({
            playerDots: 6,
            seasonFraction: 8 / 18,
            recordFraction: 58 / 96,
        });
    });

    it('keeps empty bars at the start of the season', () => {
        expect(buildTeamStatBars({ players: 0, played: 0, open: 0, pointsWon: 0, pointsLost: 0 })).toEqual({
            playerDots: 0,
            seasonFraction: 0,
            recordFraction: 0,
        });
    });

    it('caps the player dots for a large squad', () => {
        expect(buildTeamStatBars({ players: 14, played: 1, open: 0, pointsWon: 1, pointsLost: 0 }).playerDots).toBe(MAX_PLAYER_DOTS);
    });
});
