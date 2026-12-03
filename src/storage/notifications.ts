import AsyncStorage from '@react-native-async-storage/async-storage';

const SETTINGS_KEY = 'tttracker.notifications.settings';
const STATE_KEY = 'tttracker.notifications.state';

export type ReminderLead = 'dayBefore18' | 'hours3' | 'hours1';

export type NotificationSettings = {
    ttr: boolean;
    matchReminder: boolean;
    qttr: boolean;
    matchMoved: boolean;
    reminderLead: ReminderLead;
    // Mannschaften des eigenen Vereins (teamId), für die Erinnerung und Verlegung gelten.
    teamIds: string[];
};

// Eigene Baseline für die Hintergrundchecks. Die Snapshots der Startseite taugen dafür nicht, weil sie bei jedem
// Abruf im Vordergrund überschrieben werden.
export type NotificationState = {
    lastTtr?: number;
    lastTtrCheckDay?: string;
    lastQttr?: number;
    lastQttrPeriod?: string;
    lastQttrCheckDay?: string;
    // Meeting ID zu Datum (mit Uhrzeit). null heißt: noch keine Baseline, der nächste Lauf legt sie nur an.
    knownMeetings: Record<string, string> | null;
    reminderIds: string[];
    sessionExpiredNotified: boolean;
};

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
    ttr: false,
    matchReminder: false,
    qttr: false,
    matchMoved: false,
    reminderLead: 'dayBefore18',
    teamIds: [],
};

const DEFAULT_NOTIFICATION_STATE: NotificationState = {
    knownMeetings: null,
    reminderIds: [],
    sessionExpiredNotified: false,
};

const LEADS: ReminderLead[] = ['dayBefore18', 'hours3', 'hours1'];

function asRecord(value: unknown): Record<string, unknown> {
    return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function asStringArray(value: unknown) {
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

function asNumber(value: unknown) {
    return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function asString(value: unknown) {
    return typeof value === 'string' && value ? value : undefined;
}

async function readJson(key: string) {
    try {
        const raw = await AsyncStorage.getItem(key);

        return raw ? asRecord(JSON.parse(raw)) : {};
    } catch {
        return {};
    }
}

export async function getNotificationSettings(): Promise<NotificationSettings> {
    const stored = await readJson(SETTINGS_KEY);
    const lead = LEADS.find((item) => item === stored.reminderLead);

    return {
        ttr: stored.ttr === true,
        matchReminder: stored.matchReminder === true,
        qttr: stored.qttr === true,
        matchMoved: stored.matchMoved === true,
        reminderLead: lead ?? DEFAULT_NOTIFICATION_SETTINGS.reminderLead,
        teamIds: asStringArray(stored.teamIds),
    };
}

export async function updateNotificationSettings(patch: Partial<NotificationSettings>): Promise<NotificationSettings> {
    const next = { ...(await getNotificationSettings()), ...patch };

    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(next));

    return next;
}

export function hasAnyNotificationEnabled(settings: NotificationSettings) {
    return settings.ttr || settings.matchReminder || settings.qttr || settings.matchMoved;
}

export async function getNotificationState(): Promise<NotificationState> {
    const stored = await readJson(STATE_KEY);
    const known = stored.knownMeetings;

    let knownMeetings: Record<string, string> | null = null;

    if (known && typeof known === 'object' && !Array.isArray(known)) {
        knownMeetings = {};

        for (const [id, value] of Object.entries(known as Record<string, unknown>)) {
            if (typeof value === 'string') knownMeetings[id] = value;
        }
    }

    return {
        lastTtr: asNumber(stored.lastTtr),
        lastTtrCheckDay: asString(stored.lastTtrCheckDay),
        lastQttr: asNumber(stored.lastQttr),
        lastQttrPeriod: asString(stored.lastQttrPeriod),
        lastQttrCheckDay: asString(stored.lastQttrCheckDay),
        knownMeetings,
        reminderIds: asStringArray(stored.reminderIds),
        sessionExpiredNotified: stored.sessionExpiredNotified === true,
    };
}

// Liest beim Schreiben neu und ändert nur die genannten Felder, damit sich Vordergrund und Hintergrundlauf
// nicht gegenseitig mit altem Stand überschreiben. Ein Feld mit undefined wird gelöscht.
export async function updateNotificationState(patch: Partial<NotificationState>): Promise<NotificationState> {
    const next = { ...DEFAULT_NOTIFICATION_STATE, ...(await getNotificationState()), ...patch };

    await AsyncStorage.setItem(STATE_KEY, JSON.stringify(next));

    return next;
}
