import { getNotificationSettings, hasAnyNotificationEnabled } from '@/src/storage/notifications';
import { runMatchChecks } from './checks/matches';
import { createCheckContext } from './checks/context';
import { runQttrCheck } from './checks/qttr';
import { runTtrCheck } from './checks/ttr';
import { ensureChannels, isNotificationsSupported } from './notify';
import { hasNotificationPermission } from './permissions';
import { getTranslator } from './texts';

let running: Promise<void> | null = null;
// A run with force that came while one was already running: it catches up with another pass afterwards.
let rerunForced = false;

async function execute(force: boolean) {
    const settings = await getNotificationSettings();

    if (!hasAnyNotificationEnabled(settings) || !(await hasNotificationPermission())) return;

    const { t, language } = await getTranslator();

    await ensureChannels();

    const ctx = await createCheckContext({ settings, t, language, force });

    // The Q-TTR check comes after the TTR check so it reuses the history already fetched.
    // Every check has its own try/catch, an error does not stop the others.
    for (const check of [runTtrCheck, runMatchChecks, runQttrCheck]) {
        try {
            await check(ctx);
        } catch {
            // Empty on purpose, the next run tries again.
        }
    }
}

/**
 * Runs the checks one after another. Called by the background task and when the app is opened. If one is
 * already running it is shared (with `force` another pass follows). With `force` neither the daily limit nor
 * the time window applies (debug, switching on).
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
