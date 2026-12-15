import { useEffect } from 'react';

type Listener = () => void;

const listeners = new Set<Listener>();

// After a successful login, screens that wait for the official values reload their data.
export function notifyMyttConnected() {
  listeners.forEach((listener) => listener());
}

export function useOnMyttConnected(callback: Listener) {
  useEffect(() => {
    listeners.add(callback);

    return () => {
      listeners.delete(callback);
    };
  }, [callback]);
}
