export type RelayRequest = {
  id: string;
  method: 'GET' | 'POST';
  url: string;
  headers: Record<string, string>;
  body?: string;
};

export type RelayResponse = {
  id: string;
  status: number;
  contentType: string;
  body: string;
  finalUrl: string;
  remixError?: boolean;
};

/** How relayGet talks to the backend. Decoupled from client.ts to avoid circular imports. */
export type RelayTransport<T> = {
  // GET of the original path, optionally with additional headers.
  get: (headers?: Record<string, string>) => Promise<T>;
  // POST /api/relay
  upload: (body: { responses: RelayResponse[] }) => Promise<unknown>;
};
