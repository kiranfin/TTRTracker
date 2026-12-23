import { SIM_WIDGET_KEEP_MS } from '@/src/features/live-follow/simulator';
import { getFollows, subscribeFollows } from '@/src/features/live-follow/storage';
import { refreshWidgets } from './refresh';
import { isWidgetPlaced, writeWidgetSnapshot, type WidgetSnapshot } from './snapshot';

// The "Next match" widget only shows the button "Follow live" for meetings that are not already followed, and the live score only while following. If the list changes (start, stop, end), it must redraw.
// Applies equally in the app and in the headless task, so this is registered in the entry point.

const DEBOUNCE_MS = 400;

let started = false;
let timer: ReturnType<typeof setTimeout> | null = null;

async function sync() {
  try {
    const ids = (await getFollows()).map((follow) => follow.meetingId);

    // A score that is no longer followed disappears. A final score stays.
    await writeWidgetSnapshot((current) => {
      const patch: Partial<WidgetSnapshot> = {};
      const match = current.nextMatch;

      if (match && match.score !== undefined && !match.finished && !(match.meetingId && ids.includes(match.meetingId))) {
        patch.nextMatch = { ...match, score: undefined, scoreAt: undefined };
      }

      // The simulation disappears when following ends, its final score after ten minutes.
      const sim = current.simMatch;

      if (sim) {
        const gone = sim.finished
          ? sim.scoreAt === undefined || Date.now() - sim.scoreAt > SIM_WIDGET_KEEP_MS
          : !(sim.meetingId && ids.includes(sim.meetingId));

        if (gone) patch.simMatch = undefined;
      }

      return Object.keys(patch).length > 0 ? patch : null;
    });

    // Redraw even without a changed score: the button depends on the list.
    if (await isWidgetPlaced()) await refreshWidgets();
  } catch {
    // Widgets are a bonus.
  }
}

/** Registers the widget with the list of followed meetings (once per JS environment). */
export function startWidgetFollowSync() {
  if (started) return;

  started = true;

  subscribeFollows(() => {
    if (timer) clearTimeout(timer);

    timer = setTimeout(() => {
      timer = null;
      sync();
    }, DEBOUNCE_MS);
  });
}
