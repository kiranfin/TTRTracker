// Weckruf für die Schleife des Headless Tasks. App und Task laufen in derselben JS Umgebung, ein einfacher Event
// Verteiler reicht: Neue oder beendete Begegnungen beenden das Warten bis zum nächsten Abruf sofort.

const listeners = new Set<() => void>();

// Zählt die Weckrufe. Kam einer, während die Schleife gerade arbeitete (nicht wartete), darf sie nicht schlafen gehen.
let version = 0;

export function getWakeVersion() {
  return version;
}

export function wakeLiveFollow() {
  version += 1;

  listeners.forEach((listener) => listener());
}

/** Wartet `ms` Millisekunden oder bis wakeLiveFollow gerufen wird. Kam seit `seenVersion` schon ein Weckruf, sofort. */
export function sleepUntilWoken(ms: number, seenVersion: number): Promise<void> {
  if (version !== seenVersion) return Promise.resolve();

  return new Promise((resolve) => {
    let timer: ReturnType<typeof setTimeout> | null = null;

    const done = () => {
      if (timer) clearTimeout(timer);

      listeners.delete(done);
      resolve();
    };

    timer = setTimeout(done, Math.max(0, ms));
    listeners.add(done);
  });
}
