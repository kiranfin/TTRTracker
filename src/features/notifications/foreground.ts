import { getNotificationSettings, getNotificationState, updateNotificationState } from '@/src/storage/notifications';

/**
 * The home screen has just shown the TTR: the baseline of the background check catches up silently so no
 * message comes for points the user has already seen. Errors stay silent.
 */
export async function acknowledgeSeenTtr(ttr: number | undefined) {
    if (ttr === undefined) return;

    try {
        if (!(await getNotificationSettings()).ttr) return;

        if ((await getNotificationState()).lastTtr === ttr) return;

        await updateNotificationState({ lastTtr: ttr });
    } catch {
        // Then at most one more message comes.
    }
}
