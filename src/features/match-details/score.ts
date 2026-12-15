/** Splits a result like "3:1" into the home and the guest number, or null when it is not a pair ("-", "w.o."). */
export function splitScore(result: string): { home: string; guest: string } | null {
  const match = /^\s*(\d+)\s*:\s*(\d+)\s*$/.exec(result);

  return match ? { home: match[1], guest: match[2] } : null;
}
