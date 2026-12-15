import { useI18n } from '../i18n/I18nProvider';
import { EmptyState } from './EmptyState';

type ErrorStateProps = {
  title: string;
  message?: string;
  // Retry action; shown only when given
  onRetry?: () => void;
  retryLabel?: string;
};

/** A load that failed: what happened and how to try again. */
export function ErrorState({ title, message, onRetry, retryLabel }: ErrorStateProps) {
  const { t } = useI18n();

  return (
    <EmptyState
      tone="error"
      icon="alert-circle-outline"
      title={title}
      subtitle={message}
      action={onRetry ? { label: retryLabel ?? t('common.retry'), onPress: onRetry } : undefined}
    />
  );
}
