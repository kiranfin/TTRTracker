import { router } from 'expo-router';

/** Opens the club page. Without association or number nothing happens. */
export function openClub({ organization, clubNumber, title }: { organization?: string; clubNumber?: string; title?: string }) {
  if (!organization || !clubNumber) return;

  router.push({
    pathname: '/club/[clubKey]',
    params: { clubKey: `${organization}-${clubNumber}`, organization, clubNumber, title: title ?? '' },
  });
}
