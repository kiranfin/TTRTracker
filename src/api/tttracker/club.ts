import { apiGet, apiPeek } from '../client';
import { getCurrentSeason } from '../../utils/dates';
import { segment } from './shared';

export const clubApi = {
  getClubTeams(organization: string, clubNumber: string) {
    return apiGet<unknown>(
        `/api/clubs/${segment(organization)}/${segment(clubNumber)}/teams`
    );
  },
  // The teams of the club if they are already on the device (otherwise null). Never loads, so it costs no
  // request.
  peekClubTeams(organization: string, clubNumber: string) {
    return apiPeek<unknown>(`/api/clubs/${segment(organization)}/${segment(clubNumber)}/teams`);
  },
  // Logos for several clubs, refs in the format "TTBW:2055064" (at most 30). See storage/clubLogos.
  getClubLogos(refs: string[]) {
    return apiGet<unknown>('/api/clubs/logos', { clubs: refs.join(',') });
  },
  // Logo, founding year, venues, contact and board (prepared in the backend).
  getClubInfo(organization: string, clubNumber: string, season = getCurrentSeason(), clubSlug = 'x') {
    const query: Record<string, string> = {
      season: season.replace('/', '--'),
    };

    if (clubSlug?.trim() && clubSlug.trim() !== 'x') {
      query.clubSlug = clubSlug.trim();
    }

    return apiGet<unknown>(`/api/clubs/${segment(organization)}/${segment(clubNumber)}/info`, query);
  },
  getClubPlayers(
      organization: string,
      clubNumber: string,
      clubName?: string,
      androClubNr?: string
  ) {
    const query: Record<string, string> = {};

    if (clubName?.trim()) {
      query.clubName = clubName.trim();
    }

    if (androClubNr?.trim()) {
      query.androClubNr = androClubNr.trim();
    }

    return apiGet<unknown>(
        `/api/clubs/${segment(organization)}/${segment(clubNumber)}/players`,
        Object.keys(query).length > 0 ? query : undefined
    );
  },
  getClubSchedule(
      organization: string,
      clubNumber: string,
      season = getCurrentSeason().replace('/', '--'),
      dateStart?: string,
      dateEnd?: string,
      clubSlug = 'x',
      options?: { maxAgeMs?: number }
  ) {
    const query: Record<string, string> = {
      season,
    };

    if (dateStart?.trim()) {
      query.dateStart = dateStart.trim();
    }

    if (dateEnd?.trim()) {
      query.dateEnd = dateEnd.trim();
    }

    if (clubSlug?.trim() && clubSlug.trim() !== 'x') {
      query.clubSlug = clubSlug.trim();
    }

    return apiGet<unknown>(
        `/api/clubs/${segment(organization)}/${segment(clubNumber)}/schedule`,
        query,
        { maxAgeMs: options?.maxAgeMs }
    );
  },
};
