import { useEffect, useSyncExternalStore } from 'react';
import {
  clubLogoRef,
  getCachedClubLogo,
  rememberClubLogo,
  requestClubLogo,
  subscribeClubLogos,
} from '../storage/clubLogos';

// Logo URL of a club. knownUrl (e.g. from a match report) is only displayed. It is only remembered with trustKnownUrl, i.e. when it surely comes from the info of exactly this club. Otherwise a wrong assignment would poison the key everywhere. Without knownUrl the logo is loaded in a bundle.
// undefined as long as there is none or the club has none.
export function useClubLogo(organization?: string, clubNumber?: string, knownUrl?: string, trustKnownUrl = false) {
  const ref = clubLogoRef(organization, clubNumber);

  const cached = useSyncExternalStore(
      subscribeClubLogos,
      () => (ref ? getCachedClubLogo(ref) : undefined),
      () => undefined,
  );

  useEffect(() => {
    if (!ref) return;

    if (knownUrl) {
      if (trustKnownUrl) rememberClubLogo(ref, knownUrl);
    } else {
      requestClubLogo(ref);
    }
  }, [ref, knownUrl, trustKnownUrl]);

  return knownUrl ?? cached ?? undefined;
}
