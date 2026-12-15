import AsyncStorage from '@react-native-async-storage/async-storage';

const SETTINGS_KEY = 'tttracker.notifications.settings';
const STATE_KEY = 'tttracker.notifications.state';

// start: at the start of the match (with the action "Follow live").
export type ReminderLead = 'dayBefore18' | 'hours3' | 'hours1' | 'start';

export type NotificationSettings = {
    ttr: boolean;
    matchReminder: boolean;
    qttr: boolean;
    matchMoved: boolean;
    // Final result of the chosen teams
    matchResult: boolean;
    // Several times possible, e.g. the day before and at the start. Never empty.
    reminderLeads: ReminderLead[];
    // Teams of the own club (teamId) the reminder and reschedule apply to.
    teamIds: string[];
    // Teams that are saved as favorites (teamId), for reminder, reschedule and final result.
    favoriteTeamIds: string[];
};

// Own baseline for the background checks. The home screen snapshots are no good for this because they are
// overwritten on every fetch in the foreground.
export type NotificationState = {
    lastTtr?: number;
    lastTtrCheckDay?: string;
    lastQttr?: number;
    lastQttrPeriod?: string;
    lastQttrCheckDay?: string;
    // Meeting ID to date (with time). null means: no baseline yet, the next run only creates it.
    knownMeetings: Record<string, string> | null;
    reminderIds: string[];
    sessionExpiredNotified: boolean;
    // ISO time from which final results are reported. null means: no baseline yet, the next run only creates
    // it.
    resultBaseline: string | null;
    // Meetings whose final result was already reported (or skipped on purpose), at most the last 200.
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

// Formerly there was only one time (reminderLead). It becomes a list with one entry.
function readReminderLeads(stored: Record<string, unknown>): ReminderLead[] {
    const list = Array.isArray(stored.reminderLeads) ? stored.reminderLeads.filter(isReminderLead) : [];
    const leads = list.length > 0 ? list : isReminderLead(stored.reminderLead) ? [stored.reminderLead] : [];

    // Fixed order and no duplicates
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

// Rereads when writing and only changes the named fields so foreground and background run do not overwrite
// each other with an old state. A field with undefined is deleted.
export async function updateNotificationState(patch: Partial<NotificationState>): Promise<NotificationState> {
    const next = { ...DEFAULT_NOTIFICATION_STATE, ...(await getNotificationState()), ...patch };

    await AsyncStorage.setItem(STATE_KEY, JSON.stringify(next));

    return next;
}
