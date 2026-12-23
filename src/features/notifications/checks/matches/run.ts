import type { HomeClubMatch } from '@/src/features/home/types';
import { getMeClub } from '@/src/storage/meClub';
import type { CheckContext } from '../context';
import { clearReminders, scheduleReminders } from './reminders';
import { loadClubMatches, loadFavoriteTeamMatches, mergeMatches } from './loading';
import { detectMovedMatches, detectFinishedMatches } from './detect';

/**
 * Match reminder (part A), rescheduled matches (part B) and final result (part C). All work on the matches of
 * the chosen club teams and the favorite teams, which are therefore loaded only once.
 */
export async function runMatchChecks(ctx: CheckContext) {
    const { matchReminder, matchMoved, matchResult, teamIds, favoriteTeamIds } = ctx.settings;

    if (!matchReminder) await clearReminders();

    if (!matchReminder && !matchMoved && !matchResult) return;

    if (teamIds.length === 0 && favoriteTeamIds.length === 0) return;

    // Club matches only with chosen club teams and a set club.
    const wantClub = teamIds.length > 0 && Boolean(await getMeClub());

    if (!wantClub && favoriteTeamIds.length === 0) return;

    const [clubMatches, favoriteMatches] = await Promise.all([
        wantClub ? loadClubMatches() : Promise.resolve([] as HomeClubMatch[]),
        loadFavoriteTeamMatches(favoriteTeamIds),
    ]);

    // An incomplete state would delete reminders and miss reschedules, so better do nothing.
    if (!clubMatches || !favoriteMatches) return;

    const matches = mergeMatches(clubMatches, favoriteMatches);

    if (matchReminder) {
        await scheduleReminders(matches, ctx.settings, ctx.t);
    }

    if (matchMoved) {
        await detectMovedMatches(matches, ctx);
    }

    // Unfiltered list: getTrackedMatches leaves out past matches that the result needs.
    if (matchResult) {
        await detectFinishedMatches(matches, ctx);
    }
}
