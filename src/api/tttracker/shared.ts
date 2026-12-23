function findFirstArray(value: unknown, depth = 0): unknown[] | null {
  if (depth > 6) return null;
  if (Array.isArray(value)) return value;
  if (!value || typeof value !== 'object') return null;

  const object = value as Record<string, unknown>;

  for (const key of ['items', 'results', 'data', 'players', 'clubs', 'leagues', 'groups', 'rows', 'teams']) {
    const nested = findFirstArray(object[key], depth + 1);
    if (nested) return nested;
  }

  for (const nestedValue of Object.values(object)) {
    const nested = findFirstArray(nestedValue, depth + 1);
    if (nested) return nested;
  }

  return null;
}

export function normalizeList<T>(response: unknown): T[] {
  const array = findFirstArray(response);
  return array ? (array as T[]) : [];
}

export function segment(value: string) {
  return encodeURIComponent(value);
}
