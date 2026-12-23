import { useEffect, useState } from 'react';

import { createMyttGrant, getMyttGrants, getMyttStatus, revokeMyttGrant } from '@/src/api/mytt';
import { hasLocalMyttSession } from '@/src/api/myttData';
import { ttApi } from '@/src/api/tttracker';
import {
  confirmSnapshotSharing,
  forgetSharingStatus,
  hasSnapshotConsent,
  uploadOwnSnapshot,
} from '@/src/features/mytt/utils/sharing';
import { getLocalMyttCookie } from '@/src/storage/myttSession';
import { getMePlayerNuid } from '@/src/storage/mePlayer';
import { messageOf } from '@/src/utils/errorText';
import type { MyttGrant, MyttStatusView } from '../types';
import { normalizeGrants, normalizeMyttStatus } from '../utils';
import type { Translate } from './types';

function getLocalStatusView(t: Translate): MyttStatusView {
  return {
    hasSession: true,
    expired: false,
    label: t('settings.statusConnected'),
    detail: t('settings.statusLocalDetail'),
  };
}

/** myTischtennis connection status and the grants that share the own state with other users. */
export function useMyttSharingSettings(t: Translate, isAuthenticated: boolean) {
  const [myttStatus, setMyttStatus] = useState<MyttStatusView | null>(null);
  const [myttMessage, setMyttMessage] = useState<string | null>(null);
  const [myttLoading, setMyttLoading] = useState<'status' | null>(null);

  const [grants, setGrants] = useState<MyttGrant[]>([]);
  const [grantUsername, setGrantUsername] = useState('');
  const [grantMessage, setGrantMessage] = useState<string | null>(null);
  const [grantLoading, setGrantLoading] = useState<'load' | 'create' | null>(null);
  const [deletingGrantId, setDeletingGrantId] = useState<string | null>(null);

  /** Forgets status, grants and their messages (account or backend change). */
  function resetMyttView() {
    setMyttMessage(null);
    setMyttStatus(null);
    setGrantMessage(null);
    setGrants([]);
  }

  async function handleCheckMyttStatus() {
    setMyttLoading('status');
    setMyttMessage(null);

    try {
      const local = await hasLocalMyttSession();

      // Without an app account there is no server status, then only the session on the device counts.
      if (!isAuthenticated) {
        setMyttStatus(local ? getLocalStatusView(t) : normalizeMyttStatus({}, t));
        return;
      }

      try {
        const view = normalizeMyttStatus(await getMyttStatus(), t);

        setMyttStatus(local && !view.hasSession ? getLocalStatusView(t) : view);
      } catch (error) {
        // Without an app account there is no server status, the session on the device counts anyway.
        if (!local) throw error;

        setMyttStatus(getLocalStatusView(t));
      }
    } catch (error) {
      setMyttStatus(null);
      setMyttMessage(messageOf(error, t, 'settings.statusLoadError'));
    } finally {
      setMyttLoading(null);
    }
  }

  async function handleLoadGrants() {
    setGrantLoading('load');
    setGrantMessage(null);

    try {
      const response = await getMyttGrants();
      setGrants(normalizeGrants(response));
    } catch (error) {
      setGrantMessage(messageOf(error, t, 'settings.grantsLoadError'));
    } finally {
      setGrantLoading(null);
    }
  }

  // Load status and grants directly so the rows in the settings can show them.
  useEffect(() => {
    // The connection to myTischtennis needs no account, grants do.
    handleCheckMyttStatus().catch(() => undefined);

    if (!isAuthenticated) {
      setGrants([]);
      return;
    }

    handleLoadGrants().catch(() => undefined);
    // Only reload on login and logout
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  // What is shared is the state the device fetches from myTischtennis: for that the connection on the
  // device, the own player and the consent are needed. All of that is settled before the spinner so the
  // button does not spin while the app waits for an answer in the dialog. Returns the player to share.
  async function checkShareRequirements(): Promise<string | null> {
    try {
      if (!(await getLocalMyttCookie())) {
        setGrantMessage(t('settings.shareNeedsConnect'));
        return null;
      }

      const meNuid = await getMePlayerNuid();

      if (!meNuid) {
        setGrantMessage(t('settings.shareNeedsPlayer'));
        return null;
      }

      if (!(await hasSnapshotConsent()) && !(await confirmSnapshotSharing(t))) return null;

      return meNuid;
    } catch (error) {
      setGrantMessage(messageOf(error, t, 'settings.grantCreateError'));
      return null;
    }
  }

  // The recipient should not wait for the next start: fetch and upload now.
  async function uploadSnapshotNow(meNuid: string) {
    try {
      const history = await ttApi.getPlayerTtrHistory(meNuid);
      const result = await uploadOwnSnapshot({ nuid: meNuid, history, force: true });

      if (result === 'failed') setGrantMessage(t('settings.shareUploadFailed'));
    } catch {
      setGrantMessage(t('settings.shareUploadFailed'));
    }
  }

  async function handleCreateGrant() {
    setGrantMessage(null);

    const meNuid = await checkShareRequirements();

    if (!meNuid) return;

    setGrantLoading('create');

    try {
      await createMyttGrant({
        granteeUsername: grantUsername.trim(),
        scopes: ['ttr:read', 'ttr_history:read'],
      });

      forgetSharingStatus();

      setGrantUsername('');
      setGrantMessage(t('settings.grantCreated'));

      const response = await getMyttGrants();
      setGrants(normalizeGrants(response));

      await uploadSnapshotNow(meNuid);
    } catch (error) {
      setGrantMessage(messageOf(error, t, 'settings.grantCreateError'));
    } finally {
      setGrantLoading(null);
    }
  }

  async function handleRevokeGrant(grantId: string) {
    setDeletingGrantId(grantId);
    setGrantMessage(null);

    try {
      await revokeMyttGrant(grantId);
      forgetSharingStatus();
      setGrants((current) => current.filter((grant) => grant.id !== grantId));
      setGrantMessage(t('settings.grantRemoved'));
    } catch (error) {
      setGrantMessage(messageOf(error, t, 'settings.grantRemoveError'));
    } finally {
      setDeletingGrantId(null);
    }
  }

  return {
    myttStatus,
    myttMessage,
    myttLoading,
    grants,
    grantUsername,
    setGrantUsername,
    grantMessage,
    grantLoading,
    deletingGrantId,
    resetMyttView,
    handleCheckMyttStatus,
    handleLoadGrants,
    handleCreateGrant,
    handleRevokeGrant,
    canCreateGrant: grantUsername.trim().length >= 2,
  };
}
