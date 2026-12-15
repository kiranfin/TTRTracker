import type { ClubSearchResult, ClubTeam, NormalizedClub, NormalizedPlayer, PlayerSearchResult } from '../../types/tttracker';
import { getCurrentSeason } from '../dates';
import { obj, firstString, compactJoin, firstNumber, rowsFromResponse } from './values';
import { stateFromAssociation } from './league';

export function normalizePlayer(player: PlayerSearchResult): NormalizedPlayer {
  const raw = obj(player);

  const firstName = firstString(player.firstname, player.firstName, raw.first_name);
  const lastName = firstString(player.lastname, player.lastName, raw.last_name);

  const fullName =
      firstString(player.name) ??
      compactJoin([firstName, lastName], ' ') ??
      'Unbekannter Spieler';

  const personId = firstString(player.person_id, player.personId, player.playerId, raw.personID);
  const internalId = firstString(player.internal_id, raw.internalId, raw.internalID);
  const dttbPlayerId = firstString(player.dttb_player_id, raw.dttbPlayerId);

  const organization = firstString(player.organization_short, player.organization, raw.organization_short);
  const organizationName = firstString(player.organization_name, raw.organization_name);
  const state = stateFromAssociation(organization) ?? stateFromAssociation(organizationName);

  const clubName =
      firstString(player.club_name, player.clubName, player.club, raw.licence_club_name) ??
      firstString(player.licence_club)?.replace(/\s*\(\d+\)\s*$/, '') ??
      'Unbekannter Verein';

  return {
    id: internalId ?? personId ?? dttbPlayerId ?? fullName,
    fullName,
    firstName,
    lastName,
    clubName,
    licenceClub: firstString(player.licence_club),
    organization,
    organizationName,
    state,
    ttr: firstNumber(player.ttr, raw.ttr_value, raw.ttrValue),
    region: state,
    personId,
    internalId,
    dttbPlayerId,
    raw: player,
  };
}

export function normalizeClub(club: ClubSearchResult): NormalizedClub {
  const raw = obj(club);

  const clubNumber = firstString(club.clubnr, club.clubNumber, club.clubId, club.number, raw.club_id);
  const organization = firstString(club.organization_short, club.organization, club.org, raw.team_organisation_short);
  const organizationName = firstString(club.organization_name, club.association, raw.association_name);
  const state = stateFromAssociation(organization) ?? stateFromAssociation(organizationName);

  const name =
      firstString(club.clubname, club.name, raw.club_name, raw.clubName) ??
      'Unbekannter Verein';

  // Association and club number give a stable ID, myTischtennis does not always deliver external_id/id.
  const stableId = organization && clubNumber ? `${organization}:${clubNumber}` : undefined;

  return {
    id: stableId ?? firstString(club.external_id, club.id, clubNumber, name) ?? name,
    name,
    city: firstString(club.city, raw.location, raw.club_city),
    region: state,
    state,
    organization,
    organizationName,
    organizationId: firstString(club.organization_id),
    clubNumber,
    association: organizationName ?? organization,
    externalId: firstString(club.external_id),
    raw: club,
  };
}

export function normalizeTeams(response: unknown): ClubTeam[] {
  return rowsFromResponse(response).map((item, index) => {
    const team = obj(item);

    const teamId = firstString(team.team_id, team.teamId, team.id);
    const groupId = firstString(team.group_id, team.groupId, team.group);
    const season = firstString(team.season, getCurrentSeason());
    const association = firstString(team.team_organisation_short, team.organization_short, team.association, team.organization);

    return {
      id: firstString(teamId, groupId, `${index}`) ?? `${index}`,
      teamId,
      teamName: firstString(team.team_name, team.teamName, team.name) ?? 'Unbekannte Mannschaft',
      leagueName: firstString(team.league_name, team.leagueName, team.group_name, team.groupName) ?? 'Unbekannte Liga',
      groupId,
      association,
      season,
      leagueSlug: firstString(team.league_slug, team.leagueSlug, team.slug, 'x'),
      organisation: association,
      pointsWon: firstString(team.points_won, team.pointsWon),
      pointsLost: firstString(team.points_lost, team.pointsLost),
      tableRank: firstString(team.table_rank, team.tableRank, team.rank),
    };
  });
}
