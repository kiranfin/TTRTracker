import { apiGet, apiPeek } from '../client';
import type { LeagueAssociation, LeagueClassReference, LeagueRegion } from '../../types/tttracker';
import { getCurrentSeason } from '../../utils/dates';
import { segment, normalizeList } from './shared';

// Path and parameters of the league table in one place so the cache key of GET and peek stays the same.
function leagueTableRequest(
    association: string,
    season: string,
    groupId: string,
    leagueSlug: string,
    filter: 'vr' | 'rr' | 'gesamt'
) {
  return {
    path: `/api/leagues/${segment(association)}/${segment(season)}/${segment(groupId)}/table`,
    params: { leagueSlug, filter },
  };
}

export const leagueApi = {
  async getLeaguesByRegion(region: string, season = getCurrentSeason()) {
    const response = await apiGet<unknown>('/api/leagues', {
      region,
      season,
      page: 1,
      pagesize: 80,
    });

    return normalizeList(response);
  },
  getLeagueTable(
      association: string,
      season: string,
      groupId: string,
      leagueSlug = 'x',
      filter: 'vr' | 'rr' | 'gesamt' = 'gesamt'
  ) {
    const request = leagueTableRequest(association, season, groupId, leagueSlug, filter);

    return apiGet<unknown>(request.path, request.params);
  },
  // The table if it is already on the device (otherwise null). Never loads, so it costs no request.
  peekLeagueTable(
      association: string,
      season: string,
      groupId: string,
      leagueSlug = 'x',
      filter: 'vr' | 'rr' | 'gesamt' = 'gesamt'
  ) {
    const request = leagueTableRequest(association, season, groupId, leagueSlug, filter);

    return apiPeek<unknown>(request.path, request.params);
  },
  getLeagueSchedule(
      association: string,
      season: string,
      groupId: string,
      leagueSlug = 'x',
      filter: 'vr' | 'rr' | 'gesamt' = 'gesamt'
  ) {
    return apiGet<unknown>(
        `/api/leagues/${segment(association)}/${segment(season)}/${segment(groupId)}/schedule`,
        {
          leagueSlug,
          filter,
        }
    );
  },
  async getLeagueAssociations() {
    const response = await apiGet<unknown>('/api/leagues/associations');
    return normalizeList<LeagueAssociation>(response);
  },
  async getLeagueRegions(association: string, season = getCurrentSeason()) {
    const response = await apiGet<unknown>(
        `/api/leagues/${segment(association)}/regions`,
        { season }
    );

    return normalizeList<LeagueRegion>(response);
  },
  async getLeagueClasses(
      association: string,
      championship: string,
      season = getCurrentSeason(),
      type: 'ligen' | 'pokalspiele' = 'ligen'
  ) {
    const response = await apiGet<unknown>(
        `/api/leagues/${segment(association)}/classes`,
        {
          season,
          championship,
          type,
        }
    );

    return normalizeList<LeagueClassReference>(response);
  },
};
