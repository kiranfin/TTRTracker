import type { TeamInfo } from '../types';
import { unwrapData, asRecord, normalizeStringRecord, pickString, arrayValue, hasDisplayableValues, cleanValue } from './values';

// The info response contains no head_infos (region, play system, club), only the schedule delivers them.
export function normalizeTeamInfo(response: unknown, scheduleResponse?: unknown): TeamInfo | null {
    if (!response) return null;

    const data = unwrapData(response);
    const row = asRecord(data);

    if (!row) return null;

    const headInfos = asRecord(row.head_infos) ?? asRecord(asRecord(unwrapData(scheduleResponse))?.head_infos);

    const meetingsExcerpt = asRecord(row.meetings_excerpt);
    const normalizedVenues = normalizeVenueList(row.venues);
    const fallbackVenues =
        normalizedVenues.length > 0 ? normalizedVenues : normalizeVenueList(row.club_contacts, true);

    const primaryVenue =
        normalizeStringRecord(asRecord(row.venue ?? row.location)) ?? fallbackVenues[0];

    return {
        headInfos: normalizeStringRecord(headInfos),
        contact: normalizeStringRecord(asRecord(row.team_contact ?? row.contact)),
        clubContact: normalizeStringRecord(asRecord(row.club_contact)),
        venue: primaryVenue,
        venues: fallbackVenues.length > 0 ? fallbackVenues : primaryVenue ? [primaryVenue] : [],
        teamPhotoUrl: pickString(row, ['team_photo_url', 'teamPhotoUrl', 'photo_url', 'image']),
        remarks: pickString(meetingsExcerpt, ['remarks']),
        pdfVersionUrl: pickString(meetingsExcerpt, ['pdf_version_url', 'pdfVersionUrl']),
        pdfMaterialsUrl: pickString(meetingsExcerpt, ['pdf_materials_url', 'pdfMaterialsUrl']),
    };
}

export function normalizeVenueList(value: unknown, filterClubContacts = false) {
    return arrayValue(value)
        .map((item) => asRecord(item))
        .filter((item): item is Record<string, unknown> => Boolean(item))
        .filter((item) => !filterClubContacts || isVenueCandidate(item))
        .map((item) => normalizeStringRecord(item))
        .filter((item): item is Record<string, string> => Boolean(item && hasDisplayableValues(item)));
}

export function isVenueCandidate(record: Record<string, unknown>) {
    const label = cleanValue(record.label)?.toLowerCase() ?? '';

    if (label.includes('spiellokal')) {
        return true;
    }

    const hasEmail = cleanValue(record.email_home) || cleanValue(record.email_work);

    return !hasEmail && Boolean(cleanValue(record.street)) && Boolean(cleanValue(record.city));
}

export function isProbablyUrl(value?: string) {
    const cleaned = cleanValue(value);
    return Boolean(cleaned && /^https?:\/\//i.test(cleaned));
}
