import { SIM_WIDGET_KEEP_MS } from '@/src/features/live-follow/simulator';
import { getFollows, subscribeFollows } from '@/src/features/live-follow/storage';
import { refreshWidgets } from './refresh';
import { isWidgetPlaced, writeWidgetSnapshot, type WidgetSnapshot } from './snapshot';

// Das Widget "Nächstes Spiel" zeigt den Knopf "Live verfolgen" nur für Begegnungen, die nicht schon verfolgt werden,
// und den Live Stand nur während des Verfolgens. Ändert sich die Liste (Start, Beenden, Ende), muss es neu zeichnen.
// Gilt in der App und im Headless Task gleichermaßen, deshalb wird das im Einstieg angemeldet.

const DEBOUNCE_MS = 400;

let started = false;
let timer: ReturnType<typeof setTimeout> | null = null;

async function sync() {
  try {
    const ids = (await getFollows()).map((follow) => follow.meetingId);

    // Ein Stand, der nicht mehr verfolgt wird, verschwindet. Ein Endstand bleibt.
    await writeWidgetSnapshot((current) => {
      const patch: Partial<WidgetSnapshot> = {};
      const match = current.nextMatch;

      if (match && match.score !== undefined && !match.finished && !(match.meetingId && ids.includes(match.meetingId))) {
        patch.nextMatch = { ...match, score: undefined, scoreAt: undefined };
      }

      // Die Simulation verschwindet mit dem Ende des Verfolgens, ihr Endstand nach zehn Minuten.
      const sim = current.simMatch;

      if (sim) {
        const gone = sim.finished
          ? sim.scoreAt === undefined || Date.now() - sim.scoreAt > SIM_WIDGET_KEEP_MS
          : !(sim.meetingId && ids.includes(sim.meetingId));

        if (gone) patch.simMatch = undefined;
      }

      return Object.keys(patch).length > 0 ? patch : null;
    });

    // Auch ohne geänderten Stand neu zeichnen: Der Knopf hängt an der Liste.
    if (await isWidgetPlaced()) await refreshWidgets();
  } catch {
    // Widgets sind eine Zugabe.
  }
}

/** Meldet das Widget bei der Liste der verfolgten Begegnungen an (einmal je JS Umgebung). */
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
