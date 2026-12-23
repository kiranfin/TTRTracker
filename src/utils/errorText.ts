import { ApiError } from '../api/client';
import { isDebugMode } from '../debug/debugMode';
import type { TranslationKey, TranslationParams } from '../i18n';
import { describeApiError } from './apiErrors';

type Translate = (key: TranslationKey, params?: TranslationParams) => string;

/**
 * In debug mode the technical text (`devKey`), otherwise the understandable text for users (`userKey`).
 * The mode is evaluated at the call, so a switch takes effect from the next error.
 */
export function devOr(
    t: Translate,
    devKey: TranslationKey,
    userKey: TranslationKey,
    params?: TranslationParams,
): string {
  return isDebugMode() ? t(devKey, params) : t(userKey, params);
}

// Backend codes that have a hint of their own for users.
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
 * Text for an error that ends up in a message. In debug mode the raw error message, otherwise an
 * understandable text: known backend codes, then 429, 5xx and network errors, last `fallbackKey`.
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
