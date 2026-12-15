import type { LeagueReference, LeagueSearchResult, PromotionState, TableRow } from '../../types/tttracker';
import { getCurrentSeason } from '../dates';
import { obj, firstString, rowsFromResponse } from './values';

function toPromotionState(value?: string): PromotionState {
  switch (value) {
    case 'promotion':
    case 'promotionPlayoff':
    case 'relegation':
    case 'relegationPlayoff':
      return value;
    default:
      return 'none';
  }
}

export function stateFromAssociation(value?: string) {
  const text = String(value ?? '').toLowerCase();

  if (!text) return undefined;

  if (text.includes('ttbw') || text.includes('baden')) return 'Baden-Württemberg';
  if (text.includes('bttv') || text.includes('bayern')) return 'Bayern';
  if (text.includes('bettv') || text.includes('berlin')) return 'Berlin';
  if (text.includes('brandenburg')) return 'Brandenburg';
  if (text.includes('bremen')) return 'Bremen';
  if (text.includes('hamburg')) return 'Hamburg';
  if (text.includes('httv') || text.includes('hessen')) return 'Hessen';
  if (text.includes('mecklenburg')) return 'Mecklenburg-Vorpommern';
  if (text.includes('ttvn') || text.includes('niedersachsen')) return 'Niedersachsen';
  if (text.includes('wttv') || text.includes('nrw') || text.includes('westdeutsch')) return 'Nordrhein-Westfalen';
  if (text.includes('rheinland')) return 'Rheinland-Pfalz';
  if (text.includes('saarland')) return 'Saarland';
  if (text.includes('sachsen-anhalt')) return 'Sachsen-Anhalt';
  if (text.includes('sachsen')) return 'Sachsen';
  if (text.includes('schleswig')) return 'Schleswig-Holstein';
  if (text.includes('thüringen') || text.includes('thueringen')) return 'Thüringen';

  return undefined;
}

export function normalizeLeagues(response: LeagueSearchResult[], region: string): LeagueReference[] {
  const safeResponse = Array.isArray(response) ? response : [];

  return safeResponse.map((item, index) => {
    const league = obj(item);

    const groupId = firstString(
        item.groupId,
        item.group_id,
        league.group,
        league.groupID,
        league.groupId,
        league.urlid,
        league.id
    );

    const name =
        firstString(
            item.name,
            league.league_name,
            league.leagueName,
            league.group_name,
            league.groupName,
            league.title
        ) ??
        (groupId ? `Liga ${groupId}` : 'Unbekannte Liga');

    const association = firstString(
        item.association,
        item.organization,
        league.organisation,
        league.organization,
        league.team_organisation_short,
        league.league_org_short_name,
        league.association_short,
        league.association
    );

    const season = firstString(item.season, league.saison, league.season_name, getCurrentSeason()) || getCurrentSeason();

    return {
      id: firstString(item.id, groupId, `${region}-${index}`) ?? `${region}-${index}`,
      name,
      season,
      level: firstString(item.level, league.class_name, league.league_class, league.level, name),
      region: firstString(item.region, league.region, region) ?? region,
      association,
      groupId,
      leagueSlug: firstString(item.leagueSlug, item.league_slug, league.slug, league.league_slug, 'x'),
    };
  });
}

export function normalizeTable(response: unknown): TableRow[] {
  return rowsFromResponse(response).map((item, index) => {
    const row = obj(item);

    const position =
        firstString(row.table_rank, row.tableRank, row.rank, row.position, index + 1) ??
        String(index + 1);

    const clubId = firstString(row.club_id, row.clubId, row.clubnr, row.clubNumber);
    const pointsWon = firstString(row.points_won, row.pointsWon);
    const pointsLost = firstString(row.points_lost, row.pointsLost);

    const matchesWon = firstString(row.matches_won, row.matchesWon);
    const matchesLost = firstString(row.matches_lost, row.matchesLost);
    const matchesRelation = firstString(row.matches_relation, row.matchesRelation);

    return {
      id: firstString(row.team_id, row.teamId, row.id, clubId, `${position}-${index}`) ?? `${position}-${index}`,
      position,
      teamName: firstString(row.team_name, row.teamName, row.name, row.club_name) ?? 'Unbekannte Mannschaft',
      clubId,

      matches: firstString(row.meetings_count, row.matches, row.played, row.meetings, row.games_played),
      wins: firstString(row.meetings_won, row.wins, row.won),
      draws: firstString(row.meetings_tie, row.draws, row.ties),
      losses: firstString(row.meetings_lost, row.losses, row.lost),

      games: firstString(row.games, row.sets, row.matches_ratio, row.match_ratio),
      points:
          firstString(row.points, row.score, row.team_points) ??
          (pointsWon || pointsLost ? `${pointsWon ?? '0'}:${pointsLost ?? '0'}` : undefined),

      pointsWon,
      pointsLost,

      matchesWon,
      matchesLost,
      matchesRelation,
      ratio:
          matchesWon || matchesLost
              ? `${matchesWon ?? '0'}:${matchesLost ?? '0'}`
              : matchesRelation,

      tendency: firstString(row.tendency),
      riseFallState: firstString(row.rise_fall_state, row.riseFallState),
      promotionState: toPromotionState(firstString(row.promotion_state, row.promotionState)),
      isExcluded: typeof row.is_excluded === 'boolean' ? row.is_excluded : undefined,
    };
  });
}
