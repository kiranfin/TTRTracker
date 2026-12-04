// fetch mit Zeitlimit. Ohne Limit wartet ein Abruf bei einer hängenden Verbindung ewig, und ein Knopf mit
// Ladekreis dreht dann endlos. Nach Ablauf bricht der Abruf mit einem Fehler ab.

export class FetchTimeoutError extends Error {
  constructor(url: string, timeoutMs: number) {
    super(`Zeitüberschreitung nach ${Math.round(timeoutMs / 1000)} s`);
    this.name = 'FetchTimeoutError';
    // Nur der Pfad ins Log, keine Query.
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
