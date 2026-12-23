// Fetch without JS timers, for everything that must run in the background (live follow).
//
// The fetch of React Native (whatwg-fetch) delivers every response and every error through setTimeout(0). One UI pauses the timers of React Native in the background (they hang on the Choreographer), then every fetch stays pending until the app is in the foreground again. XMLHttpRequest itself reports through events of the native network module, and the timeout runs natively (OkHttp). So the response also arrives while the app is in the background.

/** Response of xhrFetch, in the shape of a fetch Response (only what is needed). */
export type FetchLikeResponse = {
  ok: boolean;
  status: number;
  headers: { get(name: string): string | null };
  text(): Promise<string>;
  // Address after redirects (xhrFetch only)
  url?: string;
};

export type XhrFetchInit = {
  method: string;
  headers: Record<string, string>;
  body?: string;
  signal?: AbortSignal;
  // Zeitlimit des nativen Requests
  timeoutMs: number;
};

function abortError() {
  const error = new Error('Aborted');

  error.name = 'AbortError';

  return error;
}

function parseHeaders(raw: string) {
  const headers = new Map<string, string>();

  for (const line of raw.split(/\r?\n/)) {
    const index = line.indexOf(':');

    if (index > 0) headers.set(line.slice(0, index).trim().toLowerCase(), line.slice(index + 1).trim());
  }

  return headers;
}

export function xhrFetch(url: string, init: XhrFetchInit): Promise<FetchLikeResponse> {
  return new Promise((resolve, reject) => {
    if (init.signal?.aborted) {
      reject(abortError());
      return;
    }

    const xhr = new XMLHttpRequest();
    let settled = false;

    const finish = (action: () => void) => {
      if (settled) return;

      settled = true;
      init.signal?.removeEventListener('abort', onAbort);
      action();
    };

    function onAbort() {
      finish(() => reject(abortError()));
      xhr.abort();
    }

    xhr.onload = () => {
      const headers = parseHeaders(xhr.getAllResponseHeaders() || '');
      const body = xhr.responseText ?? '';

      finish(() =>
        resolve({
          ok: xhr.status >= 200 && xhr.status < 300,
          status: xhr.status,
          headers: { get: (name) => headers.get(name.toLowerCase()) ?? null },
          text: () => Promise.resolve(body),
          url: xhr.responseURL || url,
        }),
      );
    };
    xhr.onerror = () => finish(() => reject(new TypeError('Network request failed')));
    xhr.ontimeout = () => finish(() => reject(new TypeError('Network request timed out')));

    init.signal?.addEventListener('abort', onAbort);

    xhr.open(init.method, url, true);
    xhr.responseType = 'text';
    xhr.timeout = init.timeoutMs;

    for (const [name, value] of Object.entries(init.headers)) {
      xhr.setRequestHeader(name, value);
    }

    xhr.send(init.body ?? null);
  });
}
