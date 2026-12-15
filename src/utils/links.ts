import { Linking, Platform } from 'react-native';

// Everything needed for maps and routes from an address. ClubAddress satisfies the type.
export type PostalAddress = {
  name?: string;
  street?: string;
  zipcode?: string;
  city?: string;
};

export function formatAddress(address: PostalAddress) {
  const cityLine = [address.zipcode, address.city].filter(Boolean).join(' ');
  return [address.street, cityLine].filter(Boolean).join(', ') || undefined;
}

// Search text for maps: name (e.g. hall) and address
function buildMapQuery(address: PostalAddress) {
  return [address.name, formatAddress(address)].filter(Boolean).join(', ');
}

export function buildMapsUrl(address: PostalAddress) {
  const query = buildMapQuery(address);
  if (!query) return undefined;

  const encoded = encodeURIComponent(query);

  return Platform.OS === 'ios'
      ? `https://maps.apple.com/?q=${encoded}`
      : `https://www.google.com/maps/search/?api=1&query=${encoded}`;
}

export function buildDirectionsUrl(address: PostalAddress) {
  const query = buildMapQuery(address);
  if (!query) return undefined;

  const encoded = encodeURIComponent(query);

  return Platform.OS === 'ios'
      ? `https://maps.apple.com/?daddr=${encoded}`
      : `https://www.google.com/maps/dir/?api=1&destination=${encoded}`;
}

export function toPhoneUrl(phone: string) {
  return `tel:${phone.replace(/[^\d+]/g, '')}`;
}

export function toMailUrl(mail: string) {
  return `mailto:${mail.trim()}`;
}

export function toWebsiteUrl(value: string) {
  return /^https?:\/\//i.test(value) ? value : `https://${value}`;
}

export function openExternalUrl(url?: string | null) {
  if (!url) return;
  Linking.openURL(url).catch(() => undefined);
}
