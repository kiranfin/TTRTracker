import { useAuth } from '@/src/auth/AuthProvider';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useAccountSettings } from './useAccountSettings';
import { useAppearanceSettings } from './useAppearanceSettings';
import { useDisplaySettings } from './useDisplaySettings';
import { useMeProfileSettings } from './useMeProfileSettings';
import { useMyttSharingSettings } from './useMyttSharingSettings';
import { useNotificationSettings } from './useNotificationSettings';
import { useServerSettings } from './useServerSettings';

/**
 * State and actions of the settings screen. Each section lives in its own hook, this one wires them
 * together where one section has to reset another (logout, backend switch).
 */
export function useSettings() {
  const { language, setLanguage, t } = useI18n();

  const appearance = useAppearanceSettings(t);
  const display = useDisplaySettings();
  const notifications = useNotificationSettings(t);
  const meProfile = useMeProfileSettings(t);

  // The sharing section needs to know the login state, the account section resets it on logout.
  const { isAuthenticated } = useAuth();
  const sharing = useMyttSharingSettings(t, isAuthenticated);
  const account = useAccountSettings(t, sharing.resetMyttView);
  const server = useServerSettings(t, () => {
    account.clearAuthMessage();
    sharing.resetMyttView();
  });

  return {
    language,
    setLanguage,
    t,
    ...appearance,
    ...display,
    ...notifications,
    ...meProfile,
    ...sharing,
    ...account,
    ...server,
  };
}

export type SettingsController = ReturnType<typeof useSettings>;
