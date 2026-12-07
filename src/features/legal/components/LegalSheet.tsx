import { BottomSheet } from '@/src/components/BottomSheet';
import { useI18n } from '@/src/i18n/I18nProvider';
import type { LegalPage } from '../content';
import { LegalView } from './LegalView';

type LegalSheetProps = {
  visible: boolean;
  onClose: () => void;
  initialPage?: LegalPage;
};

// Für die Willkommensseite: dort gibt es keinen Stack, also öffnet sich der Text in einem Sheet.
export function LegalSheet({ visible, onClose, initialPage }: LegalSheetProps) {
  const { t } = useI18n();

  return (
      <BottomSheet visible={visible} title={t('legal.title')} onClose={onClose}>
        <LegalView initialPage={initialPage} />
      </BottomSheet>
  );
}
