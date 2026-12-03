import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';

import {
    getNotificationSettings,
    hasAnyNotificationEnabled,
    type NotificationSettings,
} from '@/src/storage/notifications';
import { isNotificationsSupported } from './notify';
import { runChecks } from './runChecks';

export const NOTIFICATION_TASK = 'tttracker-notification-checks';

// Das System startet den Task etwa alle paar Stunden, nicht auf die Minute. Das Tageslimit der Checks fängt
// zu häufige Läufe ab.
const MINIMUM_INTERVAL_MINUTES = 4 * 60;

// Muss auf Modulebene stehen, damit der Task auch dann bekannt ist, wenn das System die App nur für ihn startet.
if (isNotificationsSupported) {
    TaskManager.defineTask(NOTIFICATION_TASK, async () => {
        try {
            await runChecks();

            return BackgroundTask.BackgroundTaskResult.Success;
        } catch {
            return BackgroundTask.BackgroundTaskResult.Failed;
        }
    });
}

/** Meldet den Task an, solange mindestens ein Schalter an ist, sonst ab. */
export async function syncBackgroundTask(settings?: NotificationSettings) {
    if (!isNotificationsSupported) return;

    try {
        const current = settings ?? (await getNotificationSettings());
        const registered = await TaskManager.isTaskRegisteredAsync(NOTIFICATION_TASK);

        if (hasAnyNotificationEnabled(current)) {
            if (!registered) {
                await BackgroundTask.registerTaskAsync(NOTIFICATION_TASK, { minimumInterval: MINIMUM_INTERVAL_MINUTES });
            }
        } else if (registered) {
            await BackgroundTask.unregisterTaskAsync(NOTIFICATION_TASK);
        }
    } catch {
        // Ohne Hintergrundtask laufen die Checks weiterhin beim Öffnen der App.
    }
}

/** Nur für Debug: löst den Task sofort aus (geht nur in Debug Builds). */
export function triggerBackgroundTaskForTesting() {
    return BackgroundTask.triggerTaskWorkerForTestingAsync();
}
