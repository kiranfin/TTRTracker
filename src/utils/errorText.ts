import { ApiError } from '../api/client';
import { isDebugMode } from '../debug/debugMode';
import type { TranslationKey, TranslationParams } from '../i18n';
import { describeApiError } from './apiErrors';

type Translate = (key: TranslationKey, params?: TranslationParams) => string;

/**
 * Im Debug Modus der technische Text (`devKey`), sonst der verständliche Text für Nutzer (`userKey`).
 * Der Modus wird beim Aufruf ausgewertet, ein Umschalten wirkt also ab dem nächsten Fehler.
 */
export function devOr(
    t: Translate,
    devKey: TranslationKey,
    userKey: TranslationKey,
    params?: TranslationParams,
): string {
  return isDebugMode() ? t(devKey, params) : t(userKey, params);
}

// Backend Codes, die einen eigenen Hinweis für Nutzer haben.
const KNOWN_CODES: Record<string, TranslationKey> = {
  USERNAME_EXISTS: 'errors.usernameExists',
  EMAIL_EXISTS: 'errors.emailExists',
  INVALID_CREDENTIALS: 'errors.invalidCredentials',
  USER_NOT_FOUND: 'errors.userNotFound',
  SELF_GRANT_NOT_ALLOWED: 'errors.selfGrant',
  INVALID_RESET_TOKEN: 'resetPassword.invalidToken',
  PASSWORD_TOO_SHORT: 'errors.passwordTooShort',
  INVALID_EMAIL: 'errors.invalidEmail',
};

/**
 * Text für einen Fehler, der in einer Meldung landet. Im Debug Modus die rohe Fehlermeldung, sonst ein
 * verständlicher Text: bekannte Backend Codes, dann 429, 5xx und Netzfehler, zuletzt `fallbackKey`.
 */
export function messageOf(error: unknown, t: Translate, fallbackKey: TranslationKey): string {
  if (isDebugMode() && error instanceof Error && error.message) {
    return error.message;
  }

  if (error instanceof ApiError && error.code === 'INVALID_USERNAME') {
    return t(error.reason === 'length' ? 'errors.invalidUsernameLength' : 'errors.invalidUsernameChars');
  }

  if (error instanceof ApiError && error.code && KNOWN_CODES[error.code]) {
    return t(KNOWN_CODES[error.code]);
  }

  return describeApiError(error, t, fallbackKey);
}
