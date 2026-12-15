import type { NormalizedTtrHistoryEvent } from '@/src/types/tttracker';
import { isRecord, parseOptionalNumber, parseRatioFromString, isFiniteNumber } from './numbers';

export function getPlayerHistoryData(response: unknown) {
    if (isRecord(response) && isRecord(response.data)) {
        return response.data;
    }

    if (isRecord(response)) {
        return response;
    }

    return null;
}

export function parseDateTimestamp(value?: string | null) {
    if (!value) return undefined;

    const direct = new Date(value).getTime();
    if (Number.isFinite(direct)) return direct;

    const germanDateMatch = value.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
    if (germanDateMatch) {
        const [, day, month, year] = germanDateMatch;
        const parsed = new Date(Number(year), Number(month) - 1, Number(day)).getTime();
        return Number.isFinite(parsed) ? parsed : undefined;
    }

    return undefined;
}

export function subtractMonths(date: Date, months: number) {
    const copy = new Date(date);
    copy.setMonth(copy.getMonth() - months);
    return copy;
}

export function getEventTtr(event: NormalizedTtrHistoryEvent) {
    return event.ttrAfter ?? event.ttr;
}

export function getEventWinLoss(event: NormalizedTtrHistoryEvent) {
    const eventRecord = event as Record<string, unknown>;
    const matchCount = parseOptionalNumber(event.matchCount);

    const wonFromField = parseOptionalNumber(event.matchesWon);
    const lostFromField = parseOptionalNumber(event.matchesLost);

    if (wonFromField !== undefined || lostFromField !== undefined) {
        const won = wonFromField ?? 0;
        const lost = lostFromField ?? 0;

        if (won + lost > 0) {
            return { won, lost };
        }
    }

    const possibleRatioValues: unknown[] = [
        eventRecord.ratio,
        eventRecord.record,
        eventRecord.bilanz,
        eventRecord.matchRatio,
        eventRecord.matchRecord,
        eventRecord.matchBalance,
        eventRecord.spielBilanz,
        eventRecord.spieleBilanz,
        eventRecord.result,
        eventRecord.score,
        event.title,
        event.meetingLabel,
    ];

    for (const value of possibleRatioValues) {
        const ratio = parseRatioFromString(value, matchCount);
        if (ratio) return ratio;
    }

    const won = event.matches.filter((match) => {
        return (
            isFiniteNumber(match.ownSets) &&
            isFiniteNumber(match.otherSets) &&
            match.ownSets > match.otherSets
        );
    }).length;

    const lost = event.matches.filter((match) => {
        return (
            isFiniteNumber(match.ownSets) &&
            isFiniteNumber(match.otherSets) &&
            match.ownSets < match.otherSets
        );
    }).length;

    return { won, lost };
}

// Sum of the TTR changes of the last `days` days. Without a history there is no value.
export function getTtrDeltaSince(events: NormalizedTtrHistoryEvent[], days: number) {
    if (events.length === 0) return undefined;

    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    let sum = 0;

    for (const event of events) {
        const timestamp = parseDateTimestamp(event.date);
        if (timestamp === undefined || timestamp < cutoff) continue;

        if (isFiniteNumber(event.delta)) {
            sum += event.delta;
        } else if (isFiniteNumber(event.ttrBefore) && isFiniteNumber(event.ttrAfter)) {
            sum += event.ttrAfter - event.ttrBefore;
        }
    }

    return sum;
}

export type EventMonthGroup = {
    key: string;
    // First day of the month, only for the label. Missing for entries without a date.
    month?: Date;
    events: NormalizedTtrHistoryEvent[];
};

// Groups the (already sorted) entries by month, the order is kept.
export function groupEventsByMonth(events: NormalizedTtrHistoryEvent[]) {
    const groups: EventMonthGroup[] = [];

    for (const event of events) {
        const match = event.date?.match(/^(\d{4})-(\d{2})/);
        const key = match ? `${match[1]}-${match[2]}` : 'unknown';
        const last = groups[groups.length - 1];

        if (last && last.key === key) {
            last.events.push(event);
            continue;
        }

        groups.push({
            key,
            month: match ? new Date(Number(match[1]), Number(match[2]) - 1, 1) : undefined,
            events: [event],
        });
    }

    return groups;
}

// The TTR history does not always deliver a meeting ID, the link only appears if it is there.
export function getEventMeetingId(event: NormalizedTtrHistoryEvent) {
    if (!isRecord(event.raw)) return undefined;

    const value = event.raw.meeting_id ?? event.raw.meetingId;

    if (typeof value === 'string' && value.trim()) return value.trim();
    if (typeof value === 'number' && Number.isFinite(value)) return String(value);

    return undefined;
}
