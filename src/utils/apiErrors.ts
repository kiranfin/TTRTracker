import { ApiError } from '../api/client';
import { isDebugMode } from '../debug/debugMode';
import type { TranslationKey, TranslationParams } from '../i18n';
import { formatAge } from './staleness';

type Translate = (key: TranslationKey, params?: TranslationParams) => string;

/**
 * Verständlicher Text für einen Fehler beim Laden von Backend Daten, nie der rohe Backend Text.
 * `fallbackKey` ist der Text der jeweiligen Ansicht ("Ligadaten konnten nicht geladen werden"), wenn
 * der Fehler keinen eigenen Hinweis hat. Mit `since` (Stand der noch angezeigten Daten) steht der
 * Datenstand dahinter.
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

// Im Debug Modus steht Code und Status hinter dem Text, bei einem Netzfehler "network".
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
      // Fehler des eigenen Servers, nicht von myTischtennis.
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
    // Ohne Fehlercode kommt die Antwort nicht vom Backend selbst (z.B. Reverse Proxy mit 502), sonst von myTischtennis.
    if (error.status !== undefined && error.status >= 500) {
      return error.code ? t('apiErrors.unavailable') : t('apiErrors.serverError');
    }

    return t(fallbackKey);
  }

  // fetch wirft einen TypeError ("Network request failed"), wenn der Server nicht erreichbar ist.
  if (error instanceof TypeError) return t('apiErrors.network');

  return t(fallbackKey);
}

function rateLimitMessage(error: ApiError, t: Translate) {
  const minutes = error.retryAfterSeconds ? Math.ceil(error.retryAfterSeconds / 60) : 0;

  return minutes > 1 ? t('apiErrors.rateLimited', { minutes }) : t('apiErrors.rateLimitedShort');
}
