import type { useI18n } from '@/src/i18n/I18nProvider';

/** The translate function of the i18n context, shared by the settings section hooks. */
export type Translate = ReturnType<typeof useI18n>['t'];
