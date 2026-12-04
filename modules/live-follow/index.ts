import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

// Android Dienst mit Live Update Benachrichtigung für laufende Begegnungen. Nur auf Android und nur im Dev Client oder
// Release Build, in dem das Modul eingebaut ist. Überall sonst sind alle Funktionen ohne Wirkung.

export type FollowSegment = 'won' | 'lost' | 'open';

export type FollowLabels = {
  open: string;
  stop: string;
  // Name der Kanäle in den Systemeinstellungen (laufend und Endstand)
  channel: string;
  finishedChannel: string;
};

/** Alles, was die Benachrichtigung einer Begegnung zeigt. Die Texte sind schon übersetzt. */
export type FollowNotificationState = {
  meetingId: string;
  // Erste Zeile, fett: Vereine mit dem Stand in der Mitte, vor dem Beginn "A gegen B"
  title: string;
  // Zweite Zeile: laufende und entschiedene Spiele, vor dem Beginn die Uhrzeit, am Ende "Endstand"
  scoreText: string;
  // Chip in der Statusleiste, z. B. "5:3"
  shortText: string;
  subText: string;
  // Weitere Zeilen, wenn die Benachrichtigung aufgeklappt ist (laufende und zuletzt entschiedene Spiele)
  detailText: string;
  // Ein Eintrag pro Spiel des Mannschaftskampfs (zeigt die Benachrichtigung derzeit nicht als Leiste)
  segments: FollowSegment[];
  played: number;
  total: number;
  deepLink: string;
  // Akzentfarbe der App als "#rrggbb"
  accentColor: string;
  labels: FollowLabels;
};

/**
 * Samsung zeigt Live Updates fremder Apps nur mit der Entwickleroption "Live notifications for all apps" in der Now Bar.
 * none: kein Samsung oder unter Android 16. allApps: Option ist an. needsSetting: Entwickleroptionen an, Option aus
 * (oder nicht lesbar). automation: Entwickleroptionen aus, die Now Bar läuft über den Weg, den Samsung als Gemini zeigt.
 */
export type SamsungNowBarMode = 'none' | 'allApps' | 'needsSetting' | 'automation';

type StopRequestedEvent = { meetingId: string };
type ScheduledWakeEvent = Record<string, never>;
type OpenRequestedEvent = { link: string };

type Subscription = { remove: () => void };

type NativeLiveFollow = {
  start(state: FollowNotificationState): boolean;
  update(state: FollowNotificationState): void;
  finish(state: FollowNotificationState): void;
  stop(meetingId: string): void;
  stopAll(): void;
  getActive(): string[];
  canPostPromoted(): boolean;
  openPromotionSettings(): void;
  getSamsungNowBarMode(): SamsungNowBarMode;
  openDeveloperOptions(): void;
  moveToBackground?(): boolean;
  scheduleWake(delayMs: number): void;
  cancelScheduledWake(): void;
  // Fehlt in Dev Clients, die vor dem Tipp zur Spielseite gebaut wurden
  consumeOpenRequest?(): string | null;
  addListener(eventName: 'onStopRequested', listener: (event: StopRequestedEvent) => void): Subscription;
  addListener(eventName: 'onScheduledWake', listener: (event: ScheduledWakeEvent) => void): Subscription;
  addListener(eventName: 'onOpenRequested', listener: (event: OpenRequestedEvent) => void): Subscription;
};

const native = Platform.OS === 'android' ? requireOptionalNativeModule<NativeLiveFollow>('LiveFollow') : null;

/** Ist das Modul in diesem Build vorhanden? Fehlt es (Web, iOS, alter Dev Client), gibt es kein Live verfolgen. */
export const isLiveFollowSupported = native !== null;

/** Startet den Dienst für eine Begegnung. false, wenn das System den Start verweigert oder das Modul fehlt. */
export function start(state: FollowNotificationState) {
  return native?.start(state) ?? false;
}

export function update(state: FollowNotificationState) {
  native?.update(state);
}

/** Ersetzt die laufende Benachrichtigung durch den Endstand (wegwischbar). */
export function finish(state: FollowNotificationState) {
  native?.finish(state);
}

export function stop(meetingId: string) {
  native?.stop(meetingId);
}

export function stopAll() {
  native?.stopAll();
}

/** Begegnungen, für die der Dienst gerade eine Benachrichtigung hat. */
export function getActive(): string[] {
  return native?.getActive() ?? [];
}

/** Darf die App Live Updates (Chip, Now Bar) zeigen? Erst ab Android 16, davor immer false. */
export function canPostPromoted() {
  return native?.canPostPromoted() ?? false;
}

export function openPromotionSettings() {
  native?.openPromotionSettings();
}

export function getSamsungNowBarMode(): SamsungNowBarMode {
  return native?.getSamsungNowBarMode() ?? 'none';
}

/** Entwickleroptionen öffnen, möglichst beim Eintrag für die Now Bar. Sind sie aus, die Telefoninfo. */
export function openDeveloperOptions() {
  native?.openDeveloperOptions();
}

/** Schickt die App in den Hintergrund (Spielseite bleibt offen). false, wenn das nicht geht, z. B. im alten Dev Client. */
export function moveToBackground() {
  return native?.moveToBackground?.() ?? false;
}

/** Beenden kam aus der Benachrichtigung (Knopf oder Wegwischen). */
export function addStopListener(listener: (meetingId: string) => void): Subscription {
  const subscription = native?.addListener('onStopRequested', (event) => listener(event.meetingId));

  return subscription ?? { remove: () => undefined };
}

/** Plant einen Hintergrund-Weckruf im nativen Foreground Service (unabhängig von RN-JS-Timern). */
export function scheduleWake(delayMs: number) {
  native?.scheduleWake(Math.max(0, delayMs));
}

export function cancelScheduledWake() {
  native?.cancelScheduledWake();
}

export function addScheduledWakeListener(listener: () => void): Subscription {
  const subscription = native?.addListener('onScheduledWake', () => listener());

  return subscription ?? { remove: () => undefined };
}

/**
 * Link der Seite, die ein Tipp auf die Benachrichtigung öffnen soll (deepLink des Zustands), null ohne. Nur einmal
 * lesbar. Beim kalten Start einmal beim Start abholen, bei laufender App nach addOpenListener.
 */
export function consumeOpenRequest(): string | null {
  return native?.consumeOpenRequest?.() ?? null;
}

/** Auf die Benachrichtigung wurde getippt, während die App lief. Das Ziel kommt aus consumeOpenRequest. */
export function addOpenListener(listener: () => void): Subscription {
  const subscription = native?.addListener('onOpenRequested', () => listener());

  return subscription ?? { remove: () => undefined };
}
