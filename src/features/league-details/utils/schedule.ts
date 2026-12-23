import { parseMatchDate, startOfDay } from '@/src/utils/dates';
import { useI18n } from '@/src/i18n/I18nProvider';

import type { ScheduleMatch } from '@/src/types/tttracker';
import type { SchedulePeriodFilter, RoundFilter, EnrichedScheduleMatch, ScheduleRound } from '../types';
import { addDays } from './dates';

export function roundFilterLabel(filter: RoundFilter, t: ReturnType<typeof useI18n>['t']) {
    switch (filter) {
        case 'vr':
            return t('league.firstHalf');
        case 'rr':
            return t('league.secondHalf');
        case 'all':
        default:
            return t('common.all');
    }
}

export function matchesPeriodFilter(match: ScheduleMatch, filter: SchedulePeriodFilter) {
    if (filter === 'all') return true;

    const date = parseMatchDate(match.date);
    if (!date) return false;

    const today = startOfDay(new Date());

    if (filter === 'past30') {
        return date >= addDays(today, -30) && date <= today;
    }

    if (filter === 'next30') {
        return date >= today && date <= addDays(today, 30);
    }

    return true;
}

export function enrichScheduleMatch(match: ScheduleMatch): EnrichedScheduleMatch {
    return {
        ...match,
        scheduleRound: inferScheduleRound(match),
    };
}

export function matchesRoundFilter(match: EnrichedScheduleMatch, filter: RoundFilter) {
    if (filter === 'all') return true;
    return match.scheduleRound === filter;
}

export function inferScheduleRound(match: ScheduleMatch): ScheduleRound {
    const roundName = String(match.roundName ?? '').toLowerCase();

    if (
        roundName.includes('rück') ||
        roundName.includes('rueck') ||
        roundName.includes('rr')
    ) {
        return 'rr';
    }

    if (
        roundName.includes('hin') ||
        roundName.includes('vor') ||
        roundName.includes('vr')
    ) {
        return 'vr';
    }

    const date = parseMatchDate(match.date);

    if (date) {
        const month = date.getMonth() + 1;

        // Typical season logic: July to December = first half, January to June = second half
        return month >= 7 && month <= 12 ? 'vr' : 'rr';
    }

    // Fallback, falls gar nichts erkennbar ist
    return 'vr';
}
