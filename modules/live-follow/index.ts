import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

// Android service with a live update notification for running meetings. Only on Android and only in the dev
// client or release build that includes the module. Everywhere else all functions have no effect.

export type FollowSegment = 'won' | 'lost' | 'open';

export type FollowLabels = {
  open: string;
  stop: string;
  // Name of the channels in the system settings (running and final score)
  channel: string;
  finishedChannel: string;
};

/** Everything the notification of a meeting shows. The texts are already translated. */
export type FollowNotificationState = {
  meetingId: string;
  // First row, bold: clubs with the score in the middle, before the start "A vs B"
  title: string;
  // Second row: running and decided matches, before the start the time, at the end "Final score"
  scoreText: string;
  // Chip in der Statusleiste, z. B. "5:3"
  shortText: string;
  subText: string;
  // Further rows when the notification is expanded (running and most recently decided matches)
  detailText: string;
  // One entry per match of the team match (the notification currently does not show it as a bar)
  segments: FollowSegment[];
  played: number;
  total: number;
  deepLink: string;
  // Accent color of the app as "#rrggbb"
  accentColor: string;
  labels: FollowLabels;
};

/**
 * Samsung only shows live updates of other apps in the Now Bar with the developer option "Live notifications for all apps".
 * none: not Samsung or below Android 16. allApps: option is on. needsSetting: developer options on, option off (or not readable). automation: developer options off, the Now Bar runs via the way Samsung shows as Gemini.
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
  // Missing in dev clients built before the tap to the match page
  consumeOpenRequest?(): string | null;
  addListener(eventName: 'onStopRequested', listener: (event: StopRequestedEvent) => void): Subscription;
  addListener(eventName: 'onScheduledWake', listener: (event: ScheduledWakeEvent) => void): Subscription;
  addListener(eventName: 'onOpenRequested', listener: (event: OpenRequestedEvent) => void): Subscription;
};

const native = Platform.OS === 'android' ? requireOptionalNativeModule<NativeLiveFollow>('LiveFollow') : null;

/** Is the module present in this build? If it is missing (web, iOS, old dev client), there is no live follow. */
export const isLiveFollowSupported = native !== null;

/** Starts the service for a meeting. false if the system refuses the start or the module is missing. */
export function start(state: FollowNotificationState) {
  return native?.start(state) ?? false;
}

export function update(state: FollowNotificationState) {
  native?.update(state);
}

/** Replaces the running notification with the final score (dismissible). */
export function finish(state: FollowNotificationState) {
  native?.finish(state);
}

export function stop(meetingId: string) {
  native?.stop(meetingId);
}

export function stopAll() {
  native?.stopAll();
}

/** Meetings for which the service currently has a notification. */
export function getActive(): string[] {
  return native?.getActive() ?? [];
}

/** May the app show live updates (chip, Now Bar)? Only from Android 16, before that always false. */
export function canPostPromoted() {
  return native?.canPostPromoted() ?? false;
}

export function openPromotionSettings() {
  native?.openPromotionSettings();
}

export function getSamsungNowBarMode(): SamsungNowBarMode {
  return native?.getSamsungNowBarMode() ?? 'none';
}

/** Open developer options, preferably at the entry for the Now Bar. If they are off, the phone info. */
export function openDeveloperOptions() {
  native?.openDeveloperOptions();
}

/**
 * Sends the app to the background (match page stays open). false if that is not possible, e.g. in the old dev
 * client.
 */
export function moveToBackground() {
  return native?.moveToBackground?.() ?? false;
}

/** Ending came from the notification (button or swipe away). */
export function addStopListener(listener: (meetingId: string) => void): Subscription {
  const subscription = native?.addListener('onStopRequested', (event) => listener(event.meetingId));

  return subscription ?? { remove: () => undefined };
}

/** Schedules a background wake-up in the native foreground service (independent of RN JS timers). */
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
 * Link of the page a tap on the notification should open (deepLink of the state), null without one. Readable
 * only once. At a cold start fetch it once at the start, with the app running after addOpenListener.
 */
export function consumeOpenRequest(): string | null {
  return native?.consumeOpenRequest?.() ?? null;
}

/** The notification was tapped while the app was running. The target comes from consumeOpenRequest. */
export function addOpenListener(listener: () => void): Subscription {
  const subscription = native?.addListener('onOpenRequested', () => listener());

  return subscription ?? { remove: () => undefined };
}
