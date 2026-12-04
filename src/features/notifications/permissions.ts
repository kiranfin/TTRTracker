import * as Notifications from 'expo-notifications';
import { Linking } from 'react-native';
import { appAlert } from '@/src/components/AppDialog';

import { isNotificationsSupported } from './notify';
import type { Translate } from './texts';

export type NotificationPermission = 'granted' | 'denied' | 'undetermined';

function toPermission(response: Notifications.NotificationPermissionsStatus): NotificationPermission {
    if (response.granted) return 'granted';

    return response.status === Notifications.PermissionStatus.UNDETERMINED ? 'undetermined' : 'denied';
}

export async function getNotificationPermission(): Promise<NotificationPermission> {
    if (!isNotificationsSupported) return 'denied';

    try {
        return toPermission(await Notifications.getPermissionsAsync());
    } catch {
        return 'denied';
    }
}

export async function hasNotificationPermission() {
    return (await getNotificationPermission()) === 'granted';
}

// Fragt beim ersten Mal nach. Hat der Nutzer schon abgelehnt, zeigt Android und iOS den Dialog nicht mehr.
export async function requestNotificationPermission(): Promise<NotificationPermission> {
    if (!isNotificationsSupported) return 'denied';

    try {
        const current = await Notifications.getPermissionsAsync();

        if (current.granted) return 'granted';

        if (!current.canAskAgain && current.status !== Notifications.PermissionStatus.UNDETERMINED) return 'denied';

        return toPermission(await Notifications.requestPermissionsAsync());
    } catch {
        return 'denied';
    }
}

// Hinweis mit Weg zu den Systemeinstellungen, falls die Berechtigung fehlt.
export function showPermissionDeniedAlert(t: Translate) {
    appAlert(t('settings.notifPermissionTitle'), t('settings.notifPermissionBody'), [
        { text: t('settings.notifPermissionCancel'), style: 'cancel' },
        {
            text: t('settings.notifPermissionOpenSettings'),
            onPress: () => {
                Linking.openSettings().catch(() => undefined);
            },
        },
    ]);
}
