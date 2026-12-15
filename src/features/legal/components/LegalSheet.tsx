import { BottomSheet } from '@/src/components/BottomSheet';
import { useI18n } from '@/src/i18n/I18nProvider';
import type { LegalPage } from '../content';
import { LegalView } from './LegalView';

type LegalSheetProps = {
  visible: boolean;
  onClose: () => void;
  initialPage?: LegalPage;
};

/** For the welcome page: there is no stack there, so the text opens in a sheet. */
export function LegalSheet({ visible, onClose, initialPage }: LegalSheetProps) {
  const { t } = useI18n();

  return (
      <BottomSheet visible={visible} title={t('legal.title')} onClose={onClose}>
        <LegalView initialPage={initialPage} />
      </BottomSheet>
  );
}
