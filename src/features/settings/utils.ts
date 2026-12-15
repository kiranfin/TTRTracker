import { useI18n } from '@/src/i18n/I18nProvider';
import type { MeClub } from '@/src/storage/meClub';
import type { MyttStatusView, MyttGrant } from './types';

export function unwrapData(value: unknown): unknown {
  if (!value || typeof value !== 'object') {
    return value;
  }

  const object = value as Record<string, unknown>;

  if ('data' in object) {
    return object.data;
  }

  return value;
}

export function normalizeMyttStatus(response: unknown, t: ReturnType<typeof useI18n>['t']): MyttStatusView {
  const data = unwrapData(response);

  if (!data || typeof data !== 'object') {
    return {
      hasSession: false,
      expired: false,
      label: t('settings.statusUnknown'),
      detail: t('settings.statusUnknownDetail'),
    };
  }

  const object = data as Record<string, unknown>;

  const hasSession = Boolean(
      object.ownSession ??
      object.hasOwnSession ??
      object.hasSession ??
      object.connected,
  );

  const expired = Boolean(object.expired ?? object.isExpired);

  if (hasSession && !expired) {
    return {
      hasSession,
      expired,
      label: t('settings.statusConnected'),
      detail: t('settings.statusConnectedDetail'),
    };
  }

  if (hasSession && expired) {
    return {
      hasSession,
      expired,
      label: t('settings.statusExpired'),
      detail: t('settings.statusExpiredDetail'),
    };
  }

  return {
    hasSession,
    expired,
    label: t('settings.statusDisconnected'),
    detail: t('settings.statusDisconnectedDetail'),
  };
}

export function normalizeGrants(response: unknown): MyttGrant[] {
  const data = unwrapData(response);

  if (Array.isArray(data)) {
    return data as MyttGrant[];
  }

  if (data && typeof data === 'object') {
    const object = data as Record<string, unknown>;

    if (Array.isArray(object.grants)) {
      return object.grants as MyttGrant[];
    }

    if (Array.isArray(object.items)) {
      return object.items as MyttGrant[];
    }

    if (Array.isArray(object.data)) {
      return object.data as MyttGrant[];
    }
  }

  return [];
}

export function formatClubId(club?: MeClub | null) {
  if (!club?.organization || !club.clubNumber) return '';
  return `${club.organization}:${club.clubNumber}`;
}

export function getClubDisplayName(club?: MeClub | null) {
  return club?.title ?? club?.clubName ?? '';
}

export function parseClubIdInput(value: string) {
  const raw = value.trim();

  const match = raw.match(/^([A-Za-zÄÖÜäöü]{2,10})\s*[:/_\-\s]\s*(\d{4,})$/);

  if (!match) {
    return null;
  }

  return {
    organization: match[1].toUpperCase(),
    clubNumber: match[2],
  };
}

/** The times before a match at which a reminder can fire, in the order they are shown. */
export const REMINDER_LEAD_OPTIONS = [
  { value: 'dayBefore18', labelKey: 'settings.notifLeadDayBefore18' },
  { value: 'hours3', labelKey: 'settings.notifLeadHours3' },
  { value: 'hours1', labelKey: 'settings.notifLeadHours1' },
  { value: 'start', labelKey: 'settings.notifLeadStart' },
] as const;
