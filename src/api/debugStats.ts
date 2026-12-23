import { useSyncExternalStore } from 'react';

// Small statistics for the debug area of the settings. Memory only, only for this session and this device:
// last quota at myTischtennis, counters, the latest requests and the active live polls. Without further
// imports so every part of the app can report to it without a circular dependency.

export const MAX_RECENT_CALLS = 30;

export type DebugCallSource = 'backend' | 'device';

export type DebugCall = {
  at: number;
  source: DebugCallSource;
  method: string;
  path: string;
  // HTTP Status, "ERR" bei Netzfehlern
  status: number | 'ERR';
  durationMs: number;
};

export type DebugQuota = {
  remaining: number;
  // Seconds until the reset, as reported by the header
  resetSeconds?: number;
  raw: string;
  at: number;
};

export type DebugLiveActivity = {
  count: number;
  lastAt: number;
};

export type DebugSnapshot = {
  quota: DebugQuota | null;
  backendRequests: number;
  deviceRequests: number;
  cacheFresh: number;
  cacheStale: number;
  cacheLoads: number;
  calls: DebugCall[];
  live: Record<string, DebugLiveActivity>;
};

function emptySnapshot(live: DebugSnapshot['live'] = {}): DebugSnapshot {
  return {
    quota: null,
    backendRequests: 0,
    deviceRequests: 0,
    cacheFresh: 0,
    cacheStale: 0,
    cacheLoads: 0,
    calls: [],
    live,
  };
}

let snapshot = emptySnapshot();
const listeners = new Set<() => void>();

function update(change: (current: DebugSnapshot) => Partial<DebugSnapshot>) {
  snapshot = { ...snapshot, ...change(snapshot) };
  listeners.forEach((listener) => listener());
}

function withCall(current: DebugSnapshot, call: DebugCall) {
  return [call, ...current.calls].slice(0, MAX_RECENT_CALLS);
}

function pathOnly(value: string) {
  const index = value.indexOf('?');

  return index === -1 ? value : value.slice(0, index);
}

export function subscribeDebugStats(listener: () => void) {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

export function getDebugSnapshot() {
  return snapshot;
}

export function useDebugStats() {
  return useSyncExternalStore(subscribeDebugStats, getDebugSnapshot, getDebugSnapshot);
}

/** Quota from the ratelimit header of a myTischtennis response ("r=12, t=900"). */
export function recordQuota(raw: string, remaining: number, resetSeconds?: number) {
  update(() => ({ quota: { remaining, resetSeconds, raw, at: Date.now() } }));
}

/** A request to the backend (without query, which may contain names). */
export function recordBackendRequest(call: { method: string; path: string; status: number | 'ERR'; durationMs: number }) {
  update((current) => ({
    backendRequests: current.backendRequests + 1,
    calls: withCall(current, { ...call, path: pathOnly(call.path), at: Date.now(), source: 'backend' }),
  }));
}

/** A request of the device to myTischtennis (device relay or login data). */
export function recordDeviceRequest(call: { method: string; url: string; status?: number | 'ERR'; durationMs?: number }) {
  let path = call.url;

  try {
    path = new URL(call.url).pathname;
  } catch {
    path = pathOnly(call.url);
  }

  update((current) => ({
    deviceRequests: current.deviceRequests + 1,
    calls: withCall(current, {
      at: Date.now(),
      source: 'device',
      method: call.method,
      path,
      status: call.status ?? 'ERR',
      durationMs: call.durationMs ?? 0,
    }),
  }));
}

/** fresh: fresh hit, stale: old state delivered (expired or during a pause), load: it was loaded. */
export function recordCacheEvent(kind: 'fresh' | 'stale' | 'load') {
  update((current) =>
      kind === 'fresh'
          ? { cacheFresh: current.cacheFresh + 1 }
          : kind === 'stale'
              ? { cacheStale: current.cacheStale + 1 }
              : { cacheLoads: current.cacheLoads + 1 },
  );
}

/** How many matches the hook instance `id` is currently polling live (0 removes it). */
export function setLiveActivity(id: string, count: number) {
  update((current) => {
    const live = { ...current.live };

    if (count > 0) {
      live[id] = { count, lastAt: Date.now() };
    } else {
      delete live[id];
    }

    return { live };
  });
}

/** Resets the counters. Quota and active live polls stay, they belong to the running state. */
export function resetDebugStats() {
  update((current) => ({ ...emptySnapshot(current.live), quota: current.quota }));
}
