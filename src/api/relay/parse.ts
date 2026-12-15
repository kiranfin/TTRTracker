import { type RelayRequest } from './types';

export function isRelayEnabled() {
  // Must be written exactly like this so Expo inlines the value at build time.
  return process.env.EXPO_PUBLIC_RELAY_ENABLED !== 'false';
}

export function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
}

function toRequests(value: unknown): RelayRequest[] | null {
  const requests = asRecord(value)?.requests;

  return Array.isArray(requests) && requests.length > 0 ? (requests as RelayRequest[]) : null;
}

// The response without the `relay` field and the requests from it. The caller never sees `relay`.
export function splitRelay<T>(response: T): { clean: T; requests: RelayRequest[] | null } {
  const record = asRecord(response);

  if (!record || !('relay' in record)) {
    return { clean: response, requests: null };
  }

  const { relay, ...rest } = record;

  return { clean: rest as T, requests: toRequests(relay) };
}

export function relayRequestsFromError(error: unknown): RelayRequest[] | null {
  const { code, details } = (error ?? {}) as { code?: unknown; details?: unknown };

  return code === 'RELAY_REQUIRED' ? toRequests(details) : null;
}
