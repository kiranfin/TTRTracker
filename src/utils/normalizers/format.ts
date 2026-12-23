export function formatDate(value?: string) {
  if (!value) return 'Termin offen';

  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return value;

  return `${match[3]}.${match[2]}.${match[1]}`;
}

export function formatTime(value?: string) {
  if (!value) return '';
  return value;
}
