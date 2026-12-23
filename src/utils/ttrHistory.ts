import type { NormalizedTtrHistoryEvent } from '@/src/types/tttracker';
import { isRecord } from './guards';

export function getPlayerHistoryData(response: unknown) {
    if (isRecord(response) && isRecord(response.data)) {
        return response.data;
    }

    if (isRecord(response)) {
        return response;
    }

    return null;
}

export function getEventTtr(event: NormalizedTtrHistoryEvent) {
    return event.ttrAfter ?? event.ttr;
}
