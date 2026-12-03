import { getNotificationSettings, getNotificationState, updateNotificationState } from '@/src/storage/notifications';

/**
 * Die Startseite hat den TTR gerade angezeigt: Die Baseline des Hintergrundchecks zieht still nach, damit für
 * Punkte, die der Nutzer schon gesehen hat, keine Nachricht mehr kommt. Fehler bleiben stumm.
 */
export async function acknowledgeSeenTtr(ttr: number | undefined) {
    if (ttr === undefined) return;

    try {
        if (!(await getNotificationSettings()).ttr) return;

        if ((await getNotificationState()).lastTtr === ttr) return;

        await updateNotificationState({ lastTtr: ttr });
    } catch {
        // Dann kommt höchstens eine Nachricht mehr.
    }
}
