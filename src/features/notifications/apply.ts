import { getNotificationSettings, hasAnyNotificationEnabled, type NotificationSettings } from '@/src/storage/notifications';
import { syncBackgroundTask } from './backgroundTask';
import { clearReminders } from './checks/matches';
import { runChecks } from './runChecks';

/**
 * After every change of the switches: register or unregister the task and check once right away. That way the
 * baseline is set immediately and the reminders are rescheduled. Errors stay silent.
 */
export async function applyNotificationSettings(settings?: NotificationSettings) {
    const current = settings ?? (await getNotificationSettings());

    await syncBackgroundTask(current);

    if (hasAnyNotificationEnabled(current)) {
        await runChecks({ force: true });
    } else {
        // All off: the checks no longer run, so delete the scheduled reminders here.
        await clearReminders();
    }
}
