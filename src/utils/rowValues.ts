/** The value as a string, undefined for empty values. */
export function valueToString(value: unknown) {
  if (value === undefined || value === null || value === '') return undefined;
  return String(value);
}

/** The first non-empty value of `keys` in `row`, as a string. */
export function pickString(row: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = valueToString(row[key]);
    if (value !== undefined) return value;
  }

  return undefined;
}

/** The value as a finite number, undefined otherwise. */
export function toNumber(value: unknown) {
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : undefined;
}
