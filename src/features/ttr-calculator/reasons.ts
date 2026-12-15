import type { useI18n } from '@/src/i18n/I18nProvider';
import type { KReason } from '@/src/utils/ttrFactor';

type TranslateFn = ReturnType<typeof useI18n>['t'];

const REASON_KEYS = {
  youth16: 'calculator.reasonYouth16',
  youth21: 'calculator.reasonYouth21',
  fewGames: 'calculator.reasonFewGames',
  comeback: 'calculator.reasonComeback',
} as const satisfies Record<KReason, string>;

/** Text for the surcharges that raise the change factor, or "no surcharge". */
export function reasonsLine(t: TranslateFn, reasons: KReason[]) {
  if (reasons.length === 0) return t('calculator.noSurcharge');

  return t('calculator.reasons', { list: reasons.map((reason) => t(REASON_KEYS[reason])).join(', ') });
}
