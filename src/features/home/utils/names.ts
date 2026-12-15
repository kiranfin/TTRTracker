export function formatPersonName(value?: string | null) {
  const trimmed = value?.trim();

  if (!trimmed) return '';

  if (trimmed.includes(',')) {
    const [lastName, ...firstNameParts] = trimmed.split(',');
    const firstName = firstNameParts.join(',').trim();
    const lastNameClean = lastName.trim();

    if (firstName && lastNameClean) {
      return `${firstName} ${lastNameClean}`;
    }
  }

  return trimmed;
}

export function getFirstName(value?: string | null) {
  const formatted = formatPersonName(value);

  if (!formatted) return '';

  return formatted.split(/\s+/)[0] ?? '';
}
