export type AnyRecord = Record<string, unknown>;

export function obj(value: unknown): AnyRecord {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return value as AnyRecord;
}

function firstValue(...values: unknown[]) {
  return values.find((value) => value !== undefined && value !== null && value !== '');
}

export function firstString(...values: unknown[]) {
  const value = firstValue(...values);
  if (value === undefined || value === null) return undefined;
  const text = String(value).trim();
  return text.length > 0 ? text : undefined;
}

export function firstNumber(...values: unknown[]) {
  const value = firstValue(...values);
  if (value === undefined || value === null) return undefined;
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}

function findFirstArray(value: unknown, depth = 0): unknown[] | null {
  if (depth > 7) return null;
  if (Array.isArray(value)) return value;
  if (!value || typeof value !== 'object') return null;

  const object = value as AnyRecord;

  for (const key of ['results', 'items', 'data', 'league_table', 'players', 'clubs', 'leagues', 'groups', 'rows', 'teams', 'event', 'events']) {
    const nested = findFirstArray(object[key], depth + 1);
    if (nested) return nested;
  }

  for (const nestedValue of Object.values(object)) {
    const nested = findFirstArray(nestedValue, depth + 1);
    if (nested) return nested;
  }

  return null;
}

export function rowsFromResponse(value: unknown) {
  return findFirstArray(value) ?? [];
}

export function compactJoin(parts: (string | undefined | null)[], separator = ', ') {
  return parts
      .map((part) => (part ? String(part).trim() : ''))
      .filter(Boolean)
      .join(separator);
}

export function toOptionalNumber(value: unknown): number | undefined {
  if (value === null || value === undefined) return undefined;

  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : undefined;
  }

  if (typeof value === 'string') {
    const parsed = Number(value.trim().replace(',', '.'));
    return Number.isFinite(parsed) ? parsed : undefined;
  }

  return undefined;
}
