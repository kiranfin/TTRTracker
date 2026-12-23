import { router } from 'expo-router';

// What a list can pass on about a meeting for the match page. Everything except the ID is optional: if
// something is missing, the match page gets it from the match report.
export type MatchRouteMatch = {
  id?: string;
  homeTeam?: string;
  awayTeam?: string;
  homeTeamId?: string;
  awayTeamId?: string;
};

// League of the meeting if the list knows it (league and team page)
export type MatchRouteContext = {
  title?: string;
  leagueTitle?: string;
  association?: string;
  groupId?: string;
  season?: string;
  leagueSlug?: string;
};

/** Route parameters of the match page. Empty values are passed as empty text, the page treats them as missing. */
export function buildMatchRouteParams(match: MatchRouteMatch, context: MatchRouteContext = {}) {
  return {
    meetingId: match.id ?? '',
    homeTeam: match.homeTeam ?? '',
    awayTeam: match.awayTeam ?? '',
    homeTeamId: match.homeTeamId ?? '',
    awayTeamId: match.awayTeamId ?? '',
    leagueTitle: context.leagueTitle ?? context.title ?? '',
    association: context.association ?? '',
    groupId: context.groupId ?? '',
    season: context.season ?? '',
    leagueSlug: context.leagueSlug ?? '',
  };
}

/**
 * Opens the match page. Without an ID nothing happens. `follow` starts following there (the tap on an action
 * "Follow live" counts as a start via button).
 */
export function openMatch(match: MatchRouteMatch, context?: MatchRouteContext, options: { follow?: boolean } = {}) {
  if (!match.id) return;

  router.push({
    pathname: '/match/[meetingId]',
    params: options.follow ? { ...buildMatchRouteParams(match, context), follow: '1' } : buildMatchRouteParams(match, context),
  });
}
