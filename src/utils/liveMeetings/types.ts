// What the schedule lists need from a meeting to show it live.
export type LiveMatchLike = {
  id?: string;
  date?: string;
  time?: string;
  status: string;
  homeScore?: string;
  awayScore?: string;
};

export type LiveOverlay = {
  status: 'live' | 'completed';
  homeScore?: string;
  awayScore?: string;
};
