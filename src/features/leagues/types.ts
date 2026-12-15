export type MyLeague = {
  id: string;
  title: string;
  association: string;
  groupId: string;
  season: string;
  leagueSlug?: string;
  // favorite: saved as a league, club: league of a team of the stored club
  source: 'favorite' | 'club';
  teamName?: string;
  teamId?: string;
  // State of the team from the team list of the club (source: 'club'), without a table fetch
  tableRank?: string;
  pointsWon?: string;
  pointsLost?: string;
};

// Place and points of the own team in "Your leagues", size = number of teams (if known)
export type LeagueStanding = {
  size?: number;
  rank?: string;
  points?: string;
};
