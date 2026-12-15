import { parseMatchDate } from '@/src/utils/dates';
import type { HomeClubMatch } from '@/src/features/home/types';
import { getFollows } from '@/src/features/live-follow/storage';

import { getNotificationState, updateNotificationState } from '@/src/storage/notifications';

import { presentNow } from '../../notify';

import { formatDayMonth, formatWhen } from '../../texts';

import { updateCalendarEventIfTracked } from '@/src/features/calendar/syncTeam';

import type { CheckContext } from '../context';
import { getTrackedMatches, getAllTeamIds, isSelectedTeamMatch } from './loading';

import { MAX_MOVED_PER_RUN, RESULT_WINDOW_DAYS, MAX_NOTIFIED_RESULTS, MAX_RESULTS_PER_RUN } from './constants';

import { getMatchStart } from './reminders';


// "2026-11-06" or "2026-11-06T19:30" from knownMeetings
function splitKnownValue(value: string) {
    const [date, time] = value.split('T');

    return { date: parseMatchDate(date), time };
}

function toKnownValue(match: HomeClubMatch) {
    return match.time ? `${match.date}T${match.time.slice(0, 5)}` : (match.date ?? '');
}

export async function detectMovedMatches(matches: HomeClubMatch[], ctx: CheckContext) {
    const state = await getNotificationState();
    const tracked = getTrackedMatches(matches, getAllTeamIds(ctx.settings)).filter((match) => match.date);
    const current: Record<string, string> = {};

    for (const match of tracked) current[match.id as string] = toKnownValue(match);

    // Store the new state first: if the message fails, it should not come again on every run.
    await updateNotificationState({ knownMeetings: current });

    // First run: only create the baseline.
    if (state.knownMeetings === null) return;

    // Recorded dates follow every reschedule, also beyond the limit of messages per run
    for (const match of tracked) {
        const known = state.knownMeetings[match.id as string];

        if (known !== undefined && known !== current[match.id as string]) await updateCalendarEventIfTracked(match);
    }

    let sent = 0;

    for (const match of tracked) {
        if (sent >= MAX_MOVED_PER_RUN) break;

        const id = match.id as string;
        const known = state.knownMeetings[id];
        const next = parseMatchDate(match.date);

        if (!next) continue;

        let oldLabel: string | undefined;

        if (known !== undefined) {
            if (known === current[id]) continue;

            const previous = splitKnownValue(known);
            const sameDay = previous.date && previous.date.getTime() === next.getTime();

            oldLabel = sameDay ? previous.time : previous.date ? formatDayMonth(previous.date) : undefined;
        } else if (match.moved) {
            // New in the schedule and already marked as rescheduled
            const original = parseMatchDate(match.originalDate);

            oldLabel = original ? formatDayMonth(original) : undefined;
        } else {
            continue;
        }

        const params = {
            home: match.homeTeam,
            away: match.awayTeam,
            when: formatWhen(next, match.time?.slice(0, 5), ctx.language),
            old: oldLabel ?? '',
        };

        await presentNow({
            channel: 'matches',
            title: ctx.t('notifications.movedTitle'),
            body: ctx.t(oldLabel ? 'notifications.movedBody' : 'notifications.movedBodyNoOld', params),
            target: {
                type: 'match',
                meetingId: id,
                homeTeam: match.homeTeam,
                awayTeam: match.awayTeam,
                homeTeamId: match.homeTeamId,
                awayTeamId: match.awayTeamId,
            },
        });

        sent += 1;
    }
}

function hasScore(match: HomeClubMatch) {
    const home = Number(match.homeScore);
    const away = Number(match.awayScore);

    return Number.isFinite(home) && Number.isFinite(away) && home + away > 0;
}

// Finished matches of the last days with a score in which a chosen team takes part
function getFinishedCandidates(matches: HomeClubMatch[], teamIds: string[], now: Date) {
    const since = new Date(now);

    since.setDate(since.getDate() - RESULT_WINDOW_DAYS);
    since.setHours(0, 0, 0, 0);

    return matches.filter((match) => {
        if (!match.id || match.status !== 'completed' || !hasScore(match) || !isSelectedTeamMatch(match, teamIds)) {
            return false;
        }

        const day = parseMatchDate(match.date);

        return Boolean(day && day.getTime() >= since.getTime());
    });
}

/**
 * Final result of the chosen teams. The first run only creates the baseline and remembers the matches that are already finished. After that it reports what began after the baseline and was not reported yet.
 * A match that ran via live follow already shows the final score there and is only noted.
 */
export async function detectFinishedMatches(matches: HomeClubMatch[], ctx: CheckContext) {
    const teamIds = getAllTeamIds(ctx.settings);
    const state = await getNotificationState();
    const candidates = getFinishedCandidates(matches, teamIds, ctx.now);

    const remember = (ids: string[]) =>
        [...new Set([...state.notifiedResults, ...ids])].slice(-MAX_NOTIFIED_RESULTS);

    if (state.resultBaseline === null) {
        await updateNotificationState({
            resultBaseline: ctx.now.toISOString(),
            notifiedResults: remember(candidates.map((match) => match.id as string)),
        });

        return;
    }

    const baseline = new Date(state.resultBaseline).getTime();

    const fresh = candidates
        .filter((match) => {
            if (state.notifiedResults.includes(match.id as string)) return false;

            const info = getMatchStart(match);

            return Boolean(info && info.start.getTime() > baseline);
        })
        .sort((left, right) => (left.date ?? '').localeCompare(right.date ?? ''))
        .slice(0, MAX_RESULTS_PER_RUN);

    if (fresh.length === 0) return;

    // Note it first: if the message fails, it should not come again on every run.
    await updateNotificationState({ notifiedResults: remember(fresh.map((match) => match.id as string)) });

    const followed = new Set((await getFollows()).map((follow) => follow.meetingId));

    for (const match of fresh) {
        const id = match.id as string;

        if (followed.has(id)) continue;

        const ownHome = Boolean(match.homeTeamId && teamIds.includes(match.homeTeamId));
        const home = Number(match.homeScore);
        const away = Number(match.awayScore);
        // If the home team is chosen, the match counts as "our" match as home, otherwise as guest.
        const own = ownHome ? home : away;
        const other = ownHome ? away : home;
        const outcome = ctx.t(own > other ? 'notifications.resultWin' : own < other ? 'notifications.resultLoss' : 'notifications.resultDraw');

        await presentNow({
            channel: 'results',
            title: ctx.t('notifications.resultTitle', { outcome }),
            body: ctx.t('notifications.resultBody', {
                home: match.homeTeam,
                score: `${home}:${away}`,
                away: match.awayTeam,
            }),
            target: {
                type: 'match',
                meetingId: id,
                homeTeam: match.homeTeam,
                awayTeam: match.awayTeam,
                homeTeamId: match.homeTeamId,
                awayTeamId: match.awayTeamId,
            },
        });
    }
}
