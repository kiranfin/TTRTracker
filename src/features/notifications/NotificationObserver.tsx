import * as Notifications from 'expo-notifications';
import { router, usePathname, type Href } from 'expo-router';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { addFollowOpenListener, consumeFollowOpenPath, resumeFollows } from '@/src/features/live-follow/api';
import { openMatch } from '@/src/features/match-details/navigation';
import { openPlayerProfile } from '@/src/navigation/openPlayer';
import { getMeClub } from '@/src/storage/meClub';
import { getMePlayerName } from '@/src/storage/mePlayer';
import { migrateMyttCookieAccessibility } from '@/src/storage/myttSession';
import { syncBackgroundTask } from './backgroundTask';
import { ensureChannels, FOLLOW_ACTION, isNotificationsSupported, type NotificationTarget } from './notify';
import { runChecks } from './runChecks';

// Wartet, bis die Tabs sichtbar sind, wenn die App erst durch den Tipp auf die Nachricht gestartet wurde.
const OPEN_DELAY_MS = 300;

function readTarget(data: Record<string, unknown> | undefined): NotificationTarget | null {
    if (!data) return null;

    const text = (value: unknown) => (typeof value === 'string' && value ? value : undefined);

    if (data.type === 'player' && text(data.nuid)) {
        return { type: 'player', nuid: text(data.nuid) as string };
    }

    if (data.type === 'match' && text(data.meetingId)) {
        return {
            type: 'match',
            meetingId: text(data.meetingId) as string,
            homeTeam: text(data.homeTeam),
            awayTeam: text(data.awayTeam),
            homeTeamId: text(data.homeTeamId),
            awayTeamId: text(data.awayTeamId),
        };
    }

    if (data.type === 'settings') return { type: 'settings' };

    return null;
}

async function openTarget(target: NotificationTarget, options: { follow?: boolean } = {}) {
    switch (target.type) {
        case 'player': {
            const [club, name] = await Promise.all([getMeClub(), getMePlayerName()]);

            openPlayerProfile({
                nuid: target.nuid,
                name: name ?? undefined,
                organization: club?.organization,
                clubNumber: club?.clubNumber,
                clubName: club?.clubName ?? club?.title,
            });
            return;
        }
        case 'match':
            openMatch(
                {
                    id: target.meetingId,
                    homeTeam: target.homeTeam,
                    awayTeam: target.awayTeam,
                    homeTeamId: target.homeTeamId,
                    awayTeamId: target.awayTeamId,
                },
                undefined,
                options,
            );
            return;
        case 'settings':
            router.push('/settings');
            return;
    }
}

/**
 * Hängt die Benachrichtigungen an die laufende App: Checks beim Öffnen, Hintergrundtask anmelden und den Tipp auf
 * eine Nachricht (auch aus dem kalten Start) zur richtigen Seite führen. Gehört in die Tabs, hinter das Onboarding.
 */
export function NotificationObserver() {
    const response = Notifications.useLastNotificationResponse();
    const handled = useRef<string | null>(null);
    const pathname = usePathname();
    const pathnameRef = useRef(pathname);

    useEffect(() => {
        pathnameRef.current = pathname;
    }, [pathname]);

    // Tipp auf eine Live Benachrichtigung (Now Bar): zur Spielseite dieser Begegnung. Das Ziel gibt der native Teil
    // mit, beim kalten Start im Startintent, bei laufender App per Event.
    useEffect(() => {
        const openFollow = () => {
            const path = consumeFollowOpenPath();

            if (!path) return;

            // Steht die Spielseite schon vorn, bleibt sie einfach stehen.
            if (path.split('?')[0] === pathnameRef.current) return;

            router.push(path as Href);
        };

        const timer = setTimeout(openFollow, OPEN_DELAY_MS);
        const subscription = addFollowOpenListener(openFollow);

        return () => {
            clearTimeout(timer);
            subscription.remove();
        };
    }, []);

    useEffect(() => {
        if (!isNotificationsSupported) return;

        migrateMyttCookieAccessibility().catch(() => undefined);
        ensureChannels().catch(() => undefined);
        syncBackgroundTask().catch(() => undefined);
        runChecks().catch(() => undefined);
        resumeFollows().catch(() => undefined);

        const subscription = AppState.addEventListener('change', (state) => {
            if (state !== 'active') return;

            runChecks().catch(() => undefined);
            resumeFollows().catch(() => undefined);
        });

        return () => subscription.remove();
    }, []);

    useEffect(() => {
        if (!response) return;

        // Tipp auf die Nachricht oder auf die Aktion "Live verfolgen" der Spielerinnerung
        const follow = response.actionIdentifier === FOLLOW_ACTION;

        if (!follow && response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;

        const request = response.notification.request;
        const key = `${request.identifier}:${response.notification.date}`;

        if (handled.current === key) return;

        const target = readTarget(request.content.data);

        if (!target) return;

        const timer = setTimeout(() => {
            handled.current = key;
            openTarget(target, { follow: follow && target.type === 'match' }).catch(() => undefined);
        }, OPEN_DELAY_MS);

        return () => clearTimeout(timer);
    }, [response]);

    return null;
}
