import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';

import { useI18n } from '@/src/i18n/I18nProvider';
import { showPermissionDeniedAlert } from '@/src/features/notifications/permissions';
import {
  isLiveFollowSupported,
  markNowBarHintShown,
  markPromotionHintShown,
  moveAppToBackground,
  MAX_FOLLOWS,
  openDeveloperOptions,
  openPromotionSettings,
  shouldShowNowBarHint,
  shouldShowPromotionHint,
  startFollow,
  stopFollow,
  type StartFollowInput,
} from './api';
import { useFollowState } from './useFollowState';

type UseMatchFollowOptions = {
  // Was zum Verfolgen gespeichert wird. null, solange der Spielbericht nicht da ist.
  input: StartFollowInput | null;
  // Läuft die Begegnung oder beginnt sie bald (und ist nicht beendet)?
  canFollow: boolean;
  // Die Seite wurde mit ?follow=1 geöffnet (Widget, Erinnerung): der Tipp dort zählt als Start per Knopf.
  autoFollow: boolean;
};

/** Der Knopf "Live verfolgen" der Spielseite: Zustand, Start mit allen Rückfragen und Beenden. */
export function useMatchFollow({ input, canFollow, autoFollow }: UseMatchFollowOptions) {
  const { t } = useI18n();
  const { following } = useFollowState(input?.meetingId);
  const [busy, setBusy] = useState(false);
  const autoHandled = useRef(false);

  // background: nach dem Start zurück in den Hintergrund, damit gleich die Now Bar zu sehen ist (Erinnerung, Widget).
  const start = useCallback(async (options: { background?: boolean } = {}) => {
    if (!input) return;

    setBusy(true);

    try {
      const result = await startFollow(input);

      if (result === 'permission') {
        showPermissionDeniedAlert(t);
      } else if (result === 'limit') {
        Alert.alert(t('liveFollow.limitTitle'), t('liveFollow.limitReached', { count: MAX_FOLLOWS }));
      } else if (result === 'failed') {
        Alert.alert(t('liveFollow.startFailed'));
      } else if (result === 'unsupported') {
        Alert.alert(t('liveFollow.unsupported'));
      } else if (result === 'started' && (await shouldShowPromotionHint())) {
        // Einmalig: ohne diese Einstellung gibt es keinen Chip in der Statusleiste und keine Now Bar.
        await markPromotionHintShown();

        Alert.alert(t('liveFollow.promotionTitle'), t('liveFollow.promotionHint'), [
          { text: t('liveFollow.promotionLater'), style: 'cancel' },
          { text: t('liveFollow.promotionOpen'), onPress: () => openPromotionSettings() },
        ]);
      } else if (result === 'started' && (await shouldShowNowBarHint())) {
        // Einmalig auf Samsung: Entwickleroptionen sind an, die Now Bar Option dort aber nicht.
        await markNowBarHintShown();

        Alert.alert(t('liveFollow.nowBarTitle'), t('liveFollow.nowBarHint'), [
          { text: t('liveFollow.promotionLater'), style: 'cancel' },
          { text: t('liveFollow.promotionOpen'), onPress: () => openDeveloperOptions() },
        ]);
      } else if (result === 'started' && options.background) {
        // Kein Hinweis offen: der Nutzer wollte nur das Verfolgen starten, nicht in der App bleiben.
        moveAppToBackground();
      }
    } catch {
      Alert.alert(t('liveFollow.startFailed'));
    } finally {
      setBusy(false);
    }
  }, [input, t]);

  const stop = useCallback(async () => {
    if (!input) return;

    setBusy(true);

    try {
      await stopFollow(input.meetingId);
    } finally {
      setBusy(false);
    }
  }, [input]);

  // ?follow=1 startet das Verfolgen einmal von selbst, sobald der Spielbericht da ist, und verschwindet danach.
  useEffect(() => {
    if (!autoFollow || autoHandled.current || !input) return;

    autoHandled.current = true;
    router.setParams({ follow: '' });

    if (canFollow && !following) start({ background: true }).catch(() => undefined);
  }, [autoFollow, input, canFollow, following, start]);

  return {
    visible: isLiveFollowSupported && (following || canFollow),
    following,
    busy,
    toggle: following ? stop : () => start(),
  };
}
