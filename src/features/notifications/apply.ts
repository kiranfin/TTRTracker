import { getNotificationSettings, hasAnyNotificationEnabled, type NotificationSettings } from '@/src/storage/notifications';
import { syncBackgroundTask } from './backgroundTask';
import { clearReminders } from './checks/matches';
import { runChecks } from './runChecks';

/**
 * Nach jeder Änderung der Schalter: Task anmelden bzw. abmelden und sofort einmal prüfen. So steht die Baseline
 * gleich und die Erinnerungen sind neu geplant. Fehler bleiben stumm.
 */
export async function applyNotificationSettings(settings?: NotificationSettings) {
    const current = settings ?? (await getNotificationSettings());

    await syncBackgroundTask(current);

    if (hasAnyNotificationEnabled(current)) {
        await runChecks({ force: true });
    } else {
        // Alles aus: die Checks laufen nicht mehr, also die geplanten Erinnerungen hier löschen.
        await clearReminders();
    }
}
