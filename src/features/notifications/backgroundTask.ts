import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';

import {
    getNotificationSettings,
    hasAnyNotificationEnabled,
    type NotificationSettings,
} from '@/src/storage/notifications';
import { refreshWidgetData } from '@/src/features/widget/background';
import { isWidgetPlaced } from '@/src/features/widget/snapshot';
import { isNotificationsSupported } from './notify';
import { runChecks } from './runChecks';

export const NOTIFICATION_TASK = 'tttracker-notification-checks';

// The system starts the task roughly every few hours, not to the minute. The daily limit of the checks
// catches runs that are too frequent.
const MINIMUM_INTERVAL_MINUTES = 4 * 60;

// Must be at module level so the task is known even when the system starts the app only for it.
if (isNotificationsSupported) {
    TaskManager.defineTask(NOTIFICATION_TASK, async () => {
        try {
            await runChecks();

            // Then the widgets: what the checks already delivered is fresh and is not fetched again.
            await refreshWidgetData().catch(() => undefined);

            return BackgroundTask.BackgroundTaskResult.Success;
        } catch {
            return BackgroundTask.BackgroundTaskResult.Failed;
        }
    });
}

/** Registers the task as long as at least one switch is on or a widget is placed, otherwise unregisters. */
export async function syncBackgroundTask(settings?: NotificationSettings) {
    if (!isNotificationsSupported) return;

    try {
        const current = settings ?? (await getNotificationSettings());
        const registered = await TaskManager.isTaskRegisteredAsync(NOTIFICATION_TASK);

        if (hasAnyNotificationEnabled(current) || (await isWidgetPlaced())) {
            if (!registered) {
                await BackgroundTask.registerTaskAsync(NOTIFICATION_TASK, { minimumInterval: MINIMUM_INTERVAL_MINUTES });
            }
        } else if (registered) {
            await BackgroundTask.unregisterTaskAsync(NOTIFICATION_TASK);
        }
    } catch {
        // Without the background task the checks still run when the app is opened.
    }
}

/** Debug only: triggers the task immediately (only works in debug builds). */
export function triggerBackgroundTaskForTesting() {
    return BackgroundTask.triggerTaskWorkerForTestingAsync();
}
