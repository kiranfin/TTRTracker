// fetch with a time limit. Without a limit a request on a hanging connection waits forever, and a button with
// a spinner would spin endlessly. After the limit the request aborts with an error.

export class FetchTimeoutError extends Error {
  constructor(url: string, timeoutMs: number) {
    super(`Zeitüberschreitung nach ${Math.round(timeoutMs / 1000)} s`);
    this.name = 'FetchTimeoutError';
    // Only the path in the log, no query.
    this.message += ` (${url.split('?')[0]})`;
  }
}

export async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number) {
  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (error) {
    if (timedOut) throw new FetchTimeoutError(url, timeoutMs);

    throw error;
  } finally {
    clearTimeout(timer);
  }
}
