import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { appAlert } from '@/src/components/AppDialog';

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
  // What is stored for following. null as long as the match report is not there.
  input: StartFollowInput | null;
  // Is the meeting running or does it start soon (and is not finished)?
  canFollow: boolean;
  // The page was opened with ?follow=1 (widget, reminder): the tap there counts as a start via button.
  autoFollow: boolean;
};

/** The "Follow live" button of the match page: state, start with all follow-up questions, and stop. */
export function useMatchFollow({ input, canFollow, autoFollow }: UseMatchFollowOptions) {
  const { t } = useI18n();
  const { following } = useFollowState(input?.meetingId);
  const [busy, setBusy] = useState(false);
  const autoHandled = useRef(false);

  // background: after the start back to the background so the Now Bar is visible right away (reminder,
  // widget).
  const start = useCallback(async (options: { background?: boolean } = {}) => {
    if (!input) return;

    setBusy(true);

    try {
      const result = await startFollow(input);

      if (result === 'permission') {
        showPermissionDeniedAlert(t);
      } else if (result === 'limit') {
        appAlert(t('liveFollow.limitTitle'), t('liveFollow.limitReached', { count: MAX_FOLLOWS }));
      } else if (result === 'failed') {
        appAlert(t('liveFollow.startFailed'));
      } else if (result === 'unsupported') {
        appAlert(t('liveFollow.unsupported'));
      } else if (result === 'started' && (await shouldShowPromotionHint())) {
        // Once: without this setting there is no chip in the status bar and no Now Bar.
        await markPromotionHintShown();

        appAlert(t('liveFollow.promotionTitle'), t('liveFollow.promotionHint'), [
          { text: t('liveFollow.promotionLater'), style: 'cancel' },
          { text: t('liveFollow.promotionOpen'), onPress: () => openPromotionSettings() },
        ]);
      } else if (result === 'started' && (await shouldShowNowBarHint())) {
        // Once on Samsung: developer options are on, but the Now Bar option there is not.
        await markNowBarHintShown();

        appAlert(t('liveFollow.nowBarTitle'), t('liveFollow.nowBarHint'), [
          { text: t('liveFollow.promotionLater'), style: 'cancel' },
          { text: t('liveFollow.promotionOpen'), onPress: () => openDeveloperOptions() },
        ]);
      } else if (result === 'started' && options.background) {
        // No hint open: the user only wanted to start following, not stay in the app.
        moveAppToBackground();
      }
    } catch {
      appAlert(t('liveFollow.startFailed'));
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

  // ?follow=1 starts following once by itself as soon as the match report is there, and disappears
  // afterwards.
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
