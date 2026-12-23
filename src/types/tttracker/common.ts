export type FavoriteType = 'player' | 'club' | 'league' | 'team';

export type FavoriteItem = {
  id: string;
  type: FavoriteType;
  title: string;
  subtitle?: string;
  createdAt: string;
  // TTR at the time of adding (players only)
  ttr?: number;
  params?: Record<string, string>;
};

export type HealthResponse = {
  ok: boolean;
  service?: string;
  timestamp?: string;
};
