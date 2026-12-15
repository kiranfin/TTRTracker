import type { SettingsController } from './hooks/useSettings';

export type MyttStatusView = {
  hasSession: boolean;
  expired: boolean;
  label: string;
  detail: string;
};

export type MyttGrant = {
  id: string;
  granteeUserId?: string;
  granteeUsername?: string;
  scopes?: string[];
  createdAt?: string;
  expiresAt?: string | null;
};

/** The sheets the settings screen can open. Only one is open at a time. */
export type SettingsSheetId =
  | 'mePlayer'
  | 'meClub'
  | 'ttrGoal'
  | 'birthYear'
  | 'account'
  | 'mytt'
  | 'grants'
  | 'accent'
  | 'background'
  | 'backend'
  | 'debug'
  | 'language'
  | 'notificationTeams'
  | 'notificationLead';

/** Props every section of the settings screen gets: the settings controller and a way to open a sheet. */
export type SettingsSectionProps = {
  settings: SettingsController;
  openSheet: (sheet: SettingsSheetId) => void;
};
