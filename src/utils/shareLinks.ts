import { getApiBaseUrlForTarget } from '@/src/api/apiTarget';

// Links for sharing. They point to a small page of the backend (/s/...) that offers "Open in the app" and
// leads to the store without the app. The backend never queries myTischtennis for this: the display data
// (name, TTR, state) are in the link itself. The fields are the abbreviations of the pages in the backend
// (src/pages/share.ts).

export type ShareKind = 'player' | 'match' | 'club' | 'team';

const KIND_PATHS: Record<ShareKind, string> = { player: 'p', match: 'm', club: 'c', team: 't' };

// The backend rejects longer values (200), shorter keeps the link handy in messengers too.
const MAX_VALUE_LENGTH = 150;

type ShareFields = Record<string, string | number | null | undefined>;

/**
 * The link to a player, match, club or team. Always the address of the server, also in the dev build with a
 * local target (a local link would be useless to others). Without a server address null, then it is shared
 * without a link.
 */
export function buildShareUrl(kind: ShareKind, id: string, fields: ShareFields = {}): string | null {
  const base = getApiBaseUrlForTarget('server')?.replace(/\/+$/, '');

  if (!base || !id) return null;

  const query = Object.entries(fields)
    .map(([key, value]) => [key, String(value ?? '').trim().slice(0, MAX_VALUE_LENGTH)] as const)
    .filter(([, value]) => value.length > 0)
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join('&');

  return `${base}/s/${KIND_PATHS[kind]}/${encodeURIComponent(id)}${query ? `?${query}` : ''}`;
}

/** Appends the link as a new line to the message, without a link it stays as it is. */
export function withShareLink(message: string, url: string | null) {
  return url ? `${message}\n${url}` : message;
}
