/** Lower case, trimmed and whitespace collapsed team name, used to match teams across API responses. */
export function normalizeTeamKey(teamName?: string | null) {
  return (teamName ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}
