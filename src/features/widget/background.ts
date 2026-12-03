import { ApiError } from '@/src/api/client';
import { hasLocalMyttSession } from '@/src/api/myttData';
import { ttApi } from '@/src/api/tttracker';
import { getPlayerHistoryData } from '@/src/features/home/utils';
import { loadClubMatches } from '@/src/features/notifications/checks/matches';
import { getMePlayerNuid } from '@/src/storage/mePlayer';
import { getMeClub } from '@/src/storage/meClub';
import { normalizePlayerTtrHistory } from '@/src/utils/normalizers';
import { getFreshness } from '@/src/utils/staleness';
import { isWidgetPlaced, readWidgetSnapshot } from './snapshot';
import { publishMe, publishNeedsLogin, publishNoClub, publishNoPlayer } from './writers';

// Hält die Widgets aktuell, wenn die App nicht offen ist: nur was älter ist als die Fristen, wird neu geladen, und nur
// solange ein Widget auf dem Homescreen liegt. Die Abrufe laufen über dieselben Wege wie in der App (Zwischenspeicher
// des Backends, Device Relay), ein Widget macht also keinen eigenen Verkehr zu myTischtennis.

const ME_STALE_MS = 3 * 60 * 60 * 1000;
const MATCH_STALE_MS = 3 * 60 * 60 * 1000;

async function refreshMe() {
  const nuid = await getMePlayerNuid();

  if (!nuid) {
    await publishNoPlayer();

    return;
  }

  // Ohne Verbindung zu myTischtennis gibt es hier nichts zu holen, den öffentlichen Wert liefert die Startseite.
  if (!(await hasLocalMyttSession())) return;

  try {
    const response = await ttApi.getPlayerTtrHistory(nuid, { maxAgeMs: ME_STALE_MS });
    const history = normalizePlayerTtrHistory(response);

    await publishMe(history, getPlayerHistoryData(response), { source: 'history', asOf: getFreshness(response.meta)?.since });
  } catch (error) {
    if (error instanceof ApiError && error.code === 'MYTT_AUTH_EXPIRED') await publishNeedsLogin();
  }
}

async function refreshMatch() {
  const club = await getMeClub();

  if (!club) {
    await publishNoClub();

    return;
  }

  // loadClubMatches meldet den Spielplan selbst an das Widget.
  await loadClubMatches(MATCH_STALE_MS);
}

/** Lädt die Werte nach, die für die Widgets zu alt sind. Ohne Widget auf dem Homescreen passiert nichts. */
export async function refreshWidgetData() {
  if (!(await isWidgetPlaced())) return;

  const snapshot = await readWidgetSnapshot();
  const now = Date.now();

  const jobs: Promise<unknown>[] = [];

  if (!snapshot.meAt || now - snapshot.meAt > ME_STALE_MS) jobs.push(refreshMe());
  if (!snapshot.matchAt || now - snapshot.matchAt > MATCH_STALE_MS) jobs.push(refreshMatch());

  await Promise.allSettled(jobs);
}
