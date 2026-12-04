import * as LiveFollow from '@/modules/live-follow';

// Weckruf für die Schleife des Headless Tasks. Auf Samsung pausiert One UI in bestimmten Hintergrundzuständen
// React Natives Choreographer-basierte JS-Timer. Deshalb kommt der Zeitablauf zusätzlich aus einem nativen
// Handler im Foreground Service. Der lokale Verteiler bleibt für sofortige Weckrufe aus der App erhalten.

const listeners = new Set<() => void>();

// Zählt die Weckrufe. Kam einer, während die Schleife gerade arbeitete (nicht wartete), darf sie nicht schlafen gehen.
let version = 0;

// Der native Timer meldet sich über ein Event zurück. Anders als setTimeout hängt Handler.postDelayed nicht am
// Choreographer und kann daher auch laufen, wenn One UI die Frame-Callbacks im Hintergrund pausiert.
LiveFollow.addScheduledWakeListener(wakeLiveFollow);

export function getWakeVersion() {
  return version;
}

export function wakeLiveFollow() {
  version += 1;
  LiveFollow.cancelScheduledWake();

  listeners.forEach((listener) => listener());
}

/** Wartet `ms` Millisekunden oder bis wakeLiveFollow gerufen wird. Der JS-Timer ist nur ein Fallback. */
export function sleepUntilWoken(ms: number, seenVersion: number): Promise<void> {
  if (version !== seenVersion) return Promise.resolve();

  return new Promise((resolve) => {
    let completed = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const done = () => {
      if (completed) return;
      completed = true;

      if (timer) clearTimeout(timer);
      listeners.delete(done);
      LiveFollow.cancelScheduledWake();
      resolve();
    };

    listeners.add(done);

    // Verhindert ein verlorenes Wake-up zwischen der ersten Versionsprüfung und dem Registrieren des Listeners.
    if (version !== seenVersion) {
      done();
      return;
    }

    const delay = Math.max(0, ms);
    timer = setTimeout(done, delay);
    LiveFollow.scheduleWake(delay);
  });
}
