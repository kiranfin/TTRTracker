/**
 * Accepts either a bare token or a full deep link / URL pasted from the email
 * (e.g. "tttracker://reset-password?token=XYZ") and returns the token.
 */
export function extractToken(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/[?&]token=([^&\s]+)/);

  if (match) {
    try {
      return decodeURIComponent(match[1]);
    } catch {
      return match[1];
    }
  }

  return trimmed;
}

export const MIN_PASSWORD_LENGTH = 8;
