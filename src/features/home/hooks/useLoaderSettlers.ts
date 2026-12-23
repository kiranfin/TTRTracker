import { useCallback, useRef } from 'react';

/** The loaders of the home screen that a pull to refresh can wait for. */
export type LoaderKind = 'me' | 'club' | 'events';

const SETTLE_TIMEOUT_MS = 20000;

/**
 * Lets the pull to refresh wait until a loader is done. A loader calls `settle(kind)` when it finishes,
 * `waitFor` starts one and resolves once it settled (or after a timeout).
 */
export function useLoaderSettlers() {
  const settlers = useRef<Partial<Record<LoaderKind, () => void>>>({});

  // Reports that a loader is done in case the pull to refresh is waiting for it.
  const settle = useCallback((kind: LoaderKind) => {
    settlers.current[kind]?.();
    settlers.current[kind] = undefined;
  }, []);

  // Waits until the loader is done (or gives up after 20 s) and fires the trigger.
  function waitFor(kind: LoaderKind, trigger: () => void) {
    return new Promise<void>((resolve) => {
      const timeout = setTimeout(resolve, SETTLE_TIMEOUT_MS);

      settlers.current[kind] = () => {
        clearTimeout(timeout);
        resolve();
      };

      trigger();
    });
  }

  return { settle, waitFor };
}
