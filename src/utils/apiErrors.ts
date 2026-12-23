import { ApiError } from '../api/client';
import { isDebugMode } from '../debug/debugMode';
import type { TranslationKey, TranslationParams } from '../i18n';
import { formatAge } from './staleness';

type Translate = (key: TranslationKey, params?: TranslationParams) => string;

/**
 * Understandable text for an error while loading backend data, never the raw backend text.
 * `fallbackKey` is the text of the respective view ("league data could not be loaded") when the error has no hint of its own. With `since` (state of the data still shown) the data age follows the text.
 */
export function describeApiError(
    error: unknown,
    t: Translate,
    fallbackKey: TranslationKey,
    since?: number | null,
): string {
  const message = withDebugTag(baseMessage(error, t, fallbackKey), error);

  return typeof since === 'number' ? t('apiErrors.withAge', { message, age: formatAge(t, since) }) : message;
}

// In debug mode the code and status follow the text, for a network error "network".
function withDebugTag(message: string, error: unknown): string {
  if (!isDebugMode()) return message;

  if (error instanceof ApiError) {
    const parts = [error.code, error.status !== undefined ? String(error.status) : undefined].filter(Boolean);

    return parts.length > 0 ? `${message} [${parts.join(' · ')}]` : message;
  }

  if (error instanceof TypeError) return `${message} [network]`;

  return message;
}

function baseMessage(error: unknown, t: Translate, fallbackKey: TranslationKey): string {
  if (error instanceof ApiError) {
    switch (error.code) {
      case 'UPSTREAM_BLOCKED':
        return t('apiErrors.blocked');
      case 'UPSTREAM_UNAVAILABLE':
        return t('apiErrors.unavailable');
      case 'UPSTREAM_FORMAT_CHANGED':
        return t('apiErrors.formatChanged');
      case 'UPSTREAM_DISABLED':
        return t('apiErrors.disabled');
      case 'FEATURE_DISABLED':
        return t('apiErrors.featureDisabled');
      case 'MAIL_UNAVAILABLE':
        return t('apiErrors.mailUnavailable');
      // Error of the own server, not of myTischtennis.
      case 'INTERNAL_ERROR':
      case 'ACCOUNT_STORE_UNAVAILABLE':
      case 'STORE_UNAVAILABLE':
        return t('apiErrors.serverError');
      case 'RATE_LIMITED':
        return rateLimitMessage(error, t);
      default:
        break;
    }

    if (error.status === 429) return rateLimitMessage(error, t);
    // Without an error code the response does not come from the backend itself (e.g. reverse proxy with 502),
    // otherwise from myTischtennis.
    if (error.status !== undefined && error.status >= 500) {
      return error.code ? t('apiErrors.unavailable') : t('apiErrors.serverError');
    }

    return t(fallbackKey);
  }

  // fetch throws a TypeError ("Network request failed") when the server is unreachable.
  if (error instanceof TypeError) return t('apiErrors.network');

  return t(fallbackKey);
}

function rateLimitMessage(error: ApiError, t: Translate) {
  const minutes = error.retryAfterSeconds ? Math.ceil(error.retryAfterSeconds / 60) : 0;

  return minutes > 1 ? t('apiErrors.rateLimited', { minutes }) : t('apiErrors.rateLimitedShort');
}
