import { getApiBaseUrlForTarget } from '@/src/api/apiTarget';

// Links zum Teilen. Sie zeigen auf eine kleine Seite des Backends (/s/...), die "In der App öffnen" anbietet und ohne
// App zum Store führt. Das Backend fragt myTischtennis dafür nie ab: die Anzeige Daten (Name, TTR, Stand) stehen im Link
// selbst. Die Felder sind die Kürzel der Seiten im Backend (src/pages/share.ts).

export type ShareKind = 'player' | 'match' | 'club' | 'team';

const KIND_PATHS: Record<ShareKind, string> = { player: 'p', match: 'm', club: 'c', team: 't' };

// Das Backend lehnt längere Werte ab (200), kürzer bleibt der Link auch in Messengern handlich.
const MAX_VALUE_LENGTH = 150;

type ShareFields = Record<string, string | number | null | undefined>;

/**
 * Der Link zu einem Spieler, Spiel, Verein oder einer Mannschaft. Immer die Adresse des Servers, auch im Dev Build mit
 * lokalem Ziel (ein lokaler Link wäre für andere nutzlos). Ohne Serveradresse null, dann wird ohne Link geteilt.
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

/** Hängt den Link als neue Zeile an die Nachricht, ohne Link bleibt sie wie sie ist. */
export function withShareLink(message: string, url: string | null) {
  return url ? `${message}\n${url}` : message;
}
