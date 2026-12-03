import { getStoredAccent } from '@/src/features/live-follow/context';
import { getFollows } from '@/src/features/live-follow/storage';
import { formatDayMonth, formatWhen, getTranslator, type Translate } from '@/src/features/notifications/texts';
import type { AppLanguage } from '@/src/i18n';
import { getReadableTextColor } from '@/src/theme/colorUtils';
import { FOLLOW_BEFORE_START_MS } from '@/src/utils/liveMeetings';
import { getNextMatchStartMs, readWidgetSnapshot, type WidgetNextMatch, type WidgetSnapshot } from './snapshot';

// Alles, was ein Widget beim Zeichnen braucht. Wird frisch aus den Speichern gelesen, denn gezeichnet wird auch,
// wenn die App gar nicht läuft (Headless).

const HOUR_MS = 60 * 60 * 1000;
// So lange nach dem Beginn zählt ein Spiel noch als laufend, danach ist der Eintrag veraltet.
const MATCH_RUNNING_MS = 5 * HOUR_MS;

export type WidgetEnv = {
  snapshot: WidgetSnapshot;
  t: Translate;
  language: AppLanguage;
  // Akzentfarbe der App und lesbare Schrift darauf
  accent: string;
  foreground: string;
  // Begegnungen, die gerade per "Live verfolgen" laufen
  followedIds: string[];
  now: number;
};

export async function loadWidgetEnv(): Promise<WidgetEnv> {
  const [snapshot, { t, language }, accent, follows] = await Promise.all([
    readWidgetSnapshot(),
    getTranslator(),
    getStoredAccent(),
    getFollows().catch(() => []),
  ]);

  return {
    snapshot,
    t,
    language,
    accent,
    foreground: getReadableTextColor(accent),
    followedIds: follows.map((follow) => follow.meetingId),
    now: Date.now(),
  };
}

export type WidgetSize = 'small' | 'medium' | 'large';

/** Layout nach der Größe in dp: 2x2 klein, 4x2 mittel, ab 4x3 groß. */
export function getWidgetSize(width: number, height: number): WidgetSize {
  if (width < 200 || height < 110) return 'small';
  if (height >= 185) return 'large';

  return 'medium';
}

function isSameDay(left: Date, right: Date) {
  return left.getFullYear() === right.getFullYear() && left.getMonth() === right.getMonth() && left.getDate() === right.getDate();
}

function pad(value: number) {
  return String(value).padStart(2, '0');
}

/** "Stand 14:20" am selben Tag, sonst "Stand 11.11.". Ohne Zeitpunkt null. */
export function formatAsOf(env: WidgetEnv, at: number | undefined) {
  if (!at) return null;

  const date = new Date(at);

  return isSameDay(date, new Date(env.now))
    ? env.t('widget.asOf', { time: `${pad(date.getHours())}:${pad(date.getMinutes())}` })
    : env.t('widget.asOfDay', { date: formatDayMonth(date) });
}

export function formatDelta(value: number | undefined) {
  if (value === undefined || !Number.isFinite(value)) return null;

  return value > 0 ? `+${value}` : String(value);
}

// Was zur Begegnung gehört, wenn sie läuft oder bald beginnt
type NextMatchLive = {
  match: WidgetNextMatch;
  when: string;
  // Stand "5:3", solange verfolgt wird (oder der Endstand), und wann er geholt wurde
  score?: string;
  scoreAt?: number;
  finished: boolean;
  // Der Knopf "Live verfolgen" passt: läuft oder beginnt innerhalb einer Stunde, wird noch nicht verfolgt
  canFollow: boolean;
};

export type NextMatchView =
  // Das Spiel läuft gerade (laut Spielplan, Stand oder Uhrzeit)
  | ({ kind: 'live' } & NextMatchLive)
  | ({ kind: 'scheduled' } & NextMatchLive)
  | { kind: 'none' }
  | { kind: 'noClub' }
  | { kind: 'notLoaded' };

/** Was das Widget "Nächstes Spiel" zeigt. Ein längst vorbeigegangenes Spiel zählt als keins. */
export function getNextMatchView(env: WidgetEnv): NextMatchView {
  const { snapshot, t, language, now, followedIds } = env;

  if (snapshot.hasClub === false) return { kind: 'noClub' };

  const match = snapshot.nextMatch;

  if (match === undefined) return { kind: 'notLoaded' };
  if (match === null) return { kind: 'none' };

  const start = getNextMatchStartMs(match);
  const time = match.time ?? '';

  // Ohne Uhrzeit läuft das Spiel "den ganzen Tag", mit Uhrzeit ab Beginn bis zum Ende des Fensters.
  const hasTime = Boolean(match.time);
  const end = start === null ? null : hasTime ? start + MATCH_RUNNING_MS : start + 24 * HOUR_MS;

  if (end !== null && now > end) return { kind: 'none' };

  const running = match.status === 'live' || (start !== null && now >= start && hasTime);

  const followed = Boolean(match.meetingId && followedIds.includes(match.meetingId));
  // Ein Stand zählt nur, solange verfolgt wird. Ein Endstand bleibt danach stehen.
  const finished = Boolean(match.finished && match.score !== undefined);
  const showScore = match.score !== undefined && (followed || finished);
  const canFollow =
    Boolean(match.meetingId) && !followed && !finished && (running || (start !== null && start - now <= FOLLOW_BEFORE_START_MS));

  const live: NextMatchLive = {
    match,
    when: '',
    score: showScore ? match.score : undefined,
    scoreAt: showScore ? match.scoreAt : undefined,
    finished,
    canFollow,
  };

  if (start === null) return { kind: running ? 'live' : 'scheduled', ...live, when: time };

  const startDate = new Date(start);
  const today = new Date(now);
  const tomorrow = new Date(now + 24 * HOUR_MS);

  let when: string;

  if (isSameDay(startDate, today)) when = t('widget.today', { time }).trim();
  else if (isSameDay(startDate, tomorrow)) when = t('widget.tomorrow', { time }).trim();
  else when = formatWhen(startDate, match.time, language);

  return { kind: running ? 'live' : 'scheduled', ...live, when };
}
