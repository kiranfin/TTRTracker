import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert } from 'react-native';

import { deleteMyttCookie, getMyttStatus, uploadMyttSnapshot } from '@/src/api/mytt';
import { ApiError } from '@/src/api/client';
import type { useI18n } from '@/src/i18n/I18nProvider';
import type { PlayerTtrHistoryResponse } from '@/src/types/tttracker';

type Translate = ReturnType<typeof useI18n>['t'];

// What is shared is the state the device fetched from myTischtennis (snapshot), not the login.
// The server only gets it with consent, only while a grant is alive and at most once per hour.

const CONSENT_KEY = 'tttracker.snapshotConsent';
const UPLOADED_AT_KEY = 'tttracker.snapshotUploadedAt';

const MIN_UPLOAD_INTERVAL_MS = 60 * 60 * 1000;
// For this long the answer to "is there an active grant?" counts, so not every fetch asks.
const STATUS_TTL_MS = 10 * 60 * 1000;

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

let activeGrantsCache: { value: boolean; checkedAt: number } | null = null;
// The consent is asked at most once per app start.
let consentAsked = false;

/** After creating or revoking a grant, so the next upload asks anew. */
export function forgetSharingStatus() {
  activeGrantsCache = null;
}

/** After deleting the account: forget consent and upload time so nothing is uploaded again. */
export async function resetSharingState() {
  activeGrantsCache = null;
  consentAsked = false;

  try {
    await AsyncStorage.multiRemove([CONSENT_KEY, UPLOADED_AT_KEY]);
  } catch {
    // Without access to storage the marker stays, without an account the app uploads nothing anyway.
  }
}

export async function hasSnapshotConsent() {
  try {
    return (await AsyncStorage.getItem(CONSENT_KEY)) === 'true';
  } catch {
    return false;
  }
}

async function setSnapshotConsent(value: boolean) {
  try {
    await AsyncStorage.setItem(CONSENT_KEY, String(value));
  } catch {
    // Without a stored consent the app asks again next time.
  }
}

// Consent "share snapshots". Answer true on "Share", remembered on the device.
// Deliberately the native dialog: it comes out of the grant sheet and must surely be above it. The app dialog hangs in the root layout and can vanish behind an open sheet, then the app waits forever.
export function confirmSnapshotSharing(t: Translate) {
  return new Promise<boolean>((resolve) => {
    const done = (value: boolean) => {
      if (value) setSnapshotConsent(true).catch(() => undefined);

      resolve(value);
    };

    Alert.alert(
        t('settings.shareConsentTitle'),
        t('settings.shareConsentBody'),
        [
          { text: t('settings.shareConsentCancel'), style: 'cancel', onPress: () => done(false) },
          { text: t('settings.shareConsentConfirm'), onPress: () => done(true) },
        ],
        { cancelable: true, onDismiss: () => done(false) },
    );
  });
}

/** Is there a living grant from me to someone? Without an app account or network: no. */
async function hasActiveGrants() {
  if (activeGrantsCache && Date.now() - activeGrantsCache.checkedAt < STATUS_TTL_MS) {
    return activeGrantsCache.value;
  }

  let value = false;

  try {
    value = asRecord(await getMyttStatus()).hasActiveGrants === true;
  } catch {
    value = false;
  }

  activeGrantsCache = { value, checkedAt: Date.now() };

  return value;
}

async function getUploadedAt() {
  try {
    const stored = await AsyncStorage.getItem(UPLOADED_AT_KEY);

    return stored ? Number(stored) || 0 : 0;
  } catch {
    return 0;
  }
}

async function setUploadedAt(value: number) {
  try {
    await AsyncStorage.setItem(UPLOADED_AT_KEY, String(value));
  } catch {
    // Then there may be one more upload, the server throttles anyway.
  }
}

export type UploadResult = 'uploaded' | 'skipped' | 'throttled' | 'failed';

/**
 * Uploads the history just fetched by the device (the current TTR is in it). Only with consent, only with the
 * raw response of myTischtennis (so fetched directly, not from storage) and at most once per hour, except
 * with `force` (after a new grant). Errors stay silent, the grant itself stands.
 */
export async function uploadOwnSnapshot(params: {
  nuid: string;
  history: PlayerTtrHistoryResponse;
  force?: boolean;
}): Promise<UploadResult> {
  const { nuid, history } = params;

  if (!history.raw || history.data.error || !(await hasSnapshotConsent())) return 'skipped';

  const uploadedAt = await getUploadedAt();

  if (!params.force && Date.now() - uploadedAt < MIN_UPLOAD_INTERVAL_MS) return 'skipped';

  const fetchedAt = typeof history.meta?.fetchedAt === 'string' ? history.meta.fetchedAt : new Date().toISOString();
  const body = { nuid, ttrHistory: { fetchedAt, data: history.raw } };

  try {
    try {
      await uploadMyttSnapshot(body);
    } catch (error) {
      // The player in the profile is the truth: a different stored player is replaced.
      if (!(error instanceof ApiError) || error.code !== 'PLAYER_MISMATCH') throw error;

      await uploadMyttSnapshot({ ...body, replacePlayer: true });
    }

    await setUploadedAt(Date.now());

    return 'uploaded';
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.code === 'SNAPSHOT_THROTTLED') {
        await setUploadedAt(Date.now() - MIN_UPLOAD_INTERVAL_MS + (error.retryAfterSeconds ?? 0) * 1000);

        return 'throttled';
      }

      // No grant anymore: upload nothing until a new one arises.
      if (error.code === 'NOT_SHARING') forgetSharingStatus();
    }

    return 'failed';
  }
}

/**
 * After a successful fetch of the own history: share if someone has a grant. If the user has not consented
 * yet (e.g. grant from the time with cookie upload), the app asks once per start.
 */
export async function shareSnapshotIfNeeded(params: { nuid: string; history: PlayerTtrHistoryResponse; t: Translate }) {
  if (!params.history.raw || !(await hasActiveGrants())) return;

  if (!(await hasSnapshotConsent())) {
    if (consentAsked) return;

    consentAsked = true;

    if (!(await confirmSnapshotSharing(params.t))) return;
  }

  await uploadOwnSnapshot({ nuid: params.nuid, history: params.history });
}

/**
 * The server needs no cookie anymore. Legacy data (from the time with cookie upload) is deleted.
 * Errors (no app account, server not reachable) stay silent.
 */
export async function cleanupServerSession() {
  try {
    const status = asRecord(await getMyttStatus());

    if (status.ownSession) {
      await deleteMyttCookie();
    }
  } catch {
    // Absichtlich leer.
  }
}
