import type { RichObject } from '../types';

export function pickString(row: RichObject, keys: string[]) {
  for (const key of keys) {
    const value = valueToString(row[key]);
    if (value !== undefined) return value;
  }

  return undefined;
}

export function valueToString(value: unknown) {
  if (value === undefined || value === null || value === '') return undefined;
  return String(value);
}
