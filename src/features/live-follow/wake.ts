import * as LiveFollow from '@/modules/live-follow';

// Wake-up call for the loop of the headless task. On Samsung, One UI pauses the Choreographer-based JS timers
// of React Native in certain background states. So the passage of time additionally comes from a native
// handler in the foreground service. The local dispatcher stays for immediate wake-ups from the app.

const listeners = new Set<() => void>();

// Counts the wake-ups. If one came while the loop was working (not waiting), it must not go to sleep.
let version = 0;

// The native timer reports back through an event. Unlike setTimeout, Handler.postDelayed does not depend on
// the Choreographer and can therefore run even when One UI pauses the frame callbacks in the background.
LiveFollow.addScheduledWakeListener(wakeLiveFollow);

export function getWakeVersion() {
  return version;
}

export function wakeLiveFollow() {
  version += 1;
  LiveFollow.cancelScheduledWake();

  listeners.forEach((listener) => listener());
}

/** Waits `ms` milliseconds or until wakeLiveFollow is called. The JS timer is only a fallback. */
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

    // Prevents a lost wake-up between the first version check and registering the listener.
    if (version !== seenVersion) {
      done();
      return;
    }

    const delay = Math.max(0, ms);
    timer = setTimeout(done, delay);
    LiveFollow.scheduleWake(delay);
  });
}
