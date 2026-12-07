import AsyncStorage from '@react-native-async-storage/async-storage';

const SETTINGS_KEY = 'tttracker.notifications.settings';
const STATE_KEY = 'tttracker.notifications.state';

// start: zum Spielbeginn (mit der Aktion "Live verfolgen").
export type ReminderLead = 'dayBefore18' | 'hours3' | 'hours1' | 'start';

export type NotificationSettings = {
    ttr: boolean;
    matchReminder: boolean;
    qttr: boolean;
    matchMoved: boolean;
    // Endergebnis der gewählten Mannschaften
    matchResult: boolean;
    // Mehrere Zeitpunkte möglich, z. B. am Vortag und zum Spielbeginn. Nie leer.
    reminderLeads: ReminderLead[];
    // Mannschaften des eigenen Vereins (teamId), für die Erinnerung und Verlegung gelten.
    teamIds: string[];
    // Mannschaften, die als Favorit gemerkt sind (teamId), für Erinnerung, Verlegung und Endergebnis.
    favoriteTeamIds: string[];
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
    // ISO Zeitpunkt, ab dem Endergebnisse gemeldet werden. null heißt: noch keine Baseline, der nächste Lauf legt sie nur an.
    resultBaseline: string | null;
    // Begegnungen, deren Endergebnis schon gemeldet (oder bewusst übergangen) wurde, höchstens die letzten 200.
    notifiedResults: string[];
};

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
    ttr: false,
    matchReminder: false,
    qttr: false,
    matchMoved: false,
    matchResult: false,
    reminderLeads: ['dayBefore18'],
    teamIds: [],
    favoriteTeamIds: [],
};

const DEFAULT_NOTIFICATION_STATE: NotificationState = {
    knownMeetings: null,
    reminderIds: [],
    sessionExpiredNotified: false,
    resultBaseline: null,
    notifiedResults: [],
};

export const REMINDER_LEADS: ReminderLead[] = ['dayBefore18', 'hours3', 'hours1', 'start'];

function isReminderLead(value: unknown): value is ReminderLead {
    return REMINDER_LEADS.includes(value as ReminderLead);
}

// Früher gab es nur einen Zeitpunkt (reminderLead). Der wird zur Liste mit einem Eintrag.
function readReminderLeads(stored: Record<string, unknown>): ReminderLead[] {
    const list = Array.isArray(stored.reminderLeads) ? stored.reminderLeads.filter(isReminderLead) : [];
    const leads = list.length > 0 ? list : isReminderLead(stored.reminderLead) ? [stored.reminderLead] : [];

    // Feste Reihenfolge und keine Doppelten
    const sorted = REMINDER_LEADS.filter((lead) => leads.includes(lead));

    return sorted.length > 0 ? sorted : DEFAULT_NOTIFICATION_SETTINGS.reminderLeads;
}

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
    return {
        ttr: stored.ttr === true,
        matchReminder: stored.matchReminder === true,
        qttr: stored.qttr === true,
        matchMoved: stored.matchMoved === true,
        matchResult: stored.matchResult === true,
        reminderLeads: readReminderLeads(stored),
        teamIds: asStringArray(stored.teamIds),
        favoriteTeamIds: asStringArray(stored.favoriteTeamIds),
    };
}

export async function updateNotificationSettings(patch: Partial<NotificationSettings>): Promise<NotificationSettings> {
    const next = { ...(await getNotificationSettings()), ...patch };

    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(next));

    return next;
}

export function hasAnyNotificationEnabled(settings: NotificationSettings) {
    return settings.ttr || settings.matchReminder || settings.qttr || settings.matchMoved || settings.matchResult;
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
        resultBaseline: asString(stored.resultBaseline) ?? null,
        notifiedResults: asStringArray(stored.notifiedResults),
    };
}

// Liest beim Schreiben neu und ändert nur die genannten Felder, damit sich Vordergrund und Hintergrundlauf
// nicht gegenseitig mit altem Stand überschreiben. Ein Feld mit undefined wird gelöscht.
export async function updateNotificationState(patch: Partial<NotificationState>): Promise<NotificationState> {
    const next = { ...DEFAULT_NOTIFICATION_STATE, ...(await getNotificationState()), ...patch };

    await AsyncStorage.setItem(STATE_KEY, JSON.stringify(next));

    return next;
}
