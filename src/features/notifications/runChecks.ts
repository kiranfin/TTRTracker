import { getNotificationSettings, hasAnyNotificationEnabled } from '@/src/storage/notifications';
import { runMatchChecks } from './checks/matches';
import { createCheckContext } from './checks/context';
import { runQttrCheck } from './checks/qttr';
import { runTtrCheck } from './checks/ttr';
import { ensureChannels, isNotificationsSupported } from './notify';
import { hasNotificationPermission } from './permissions';
import { getTranslator } from './texts';

let running: Promise<void> | null = null;
// Ein Lauf mit force, der kam, während schon einer lief: er holt danach einen weiteren Durchgang nach.
let rerunForced = false;

async function execute(force: boolean) {
    const settings = await getNotificationSettings();

    if (!hasAnyNotificationEnabled(settings) || !(await hasNotificationPermission())) return;

    const { t, language } = await getTranslator();

    await ensureChannels();

    const ctx = await createCheckContext({ settings, t, language, force });

    // Der Q-TTR Check kommt nach dem TTR Check, damit er den schon geholten Verlauf wiederverwendet.
    // Jeder Check hat sein eigenes try/catch, ein Fehler stoppt die anderen nicht.
    for (const check of [runTtrCheck, runMatchChecks, runQttrCheck]) {
        try {
            await check(ctx);
        } catch {
            // Absichtlich leer, der nächste Lauf versucht es erneut.
        }
    }
}

/**
 * Führt die Checks nacheinander aus. Aufgerufen vom Hintergrundtask und beim Öffnen der App. Läuft schon einer,
 * wird er mitbenutzt (mit `force` folgt danach noch ein Durchgang). Mit `force` gelten weder Tageslimit noch Uhrzeitfenster (Debug, Einschalten).
 */
export function runChecks(options: { force?: boolean } = {}) {
    if (!isNotificationsSupported) return Promise.resolve();

    if (running) {
        if (options.force) rerunForced = true;

        return running;
    }

    running = (async () => {
        try {
            await execute(options.force === true);

            while (rerunForced) {
                rerunForced = false;
                await execute(true);
            }
        } finally {
            running = null;
        }
    })();

    return running;
}
