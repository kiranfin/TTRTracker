import { router, type Href } from 'expo-router';

/**
 * Wechselt den Tab. Die Detailseiten liegen mit den Tabs in einem gemeinsamen Stack, deshalb wird
 * der Stack zuerst auf die Startseite zurückgesetzt und der Ziel Tab danach darauf gelegt.
 * Zurück auf einer Tab Wurzel führt so nach Home.
 */
export function goToTab(href: Href, pathname: string) {
  if (pathname === href) return;

  if (router.canDismiss()) {
    router.dismissAll();
  }

  if (href !== '/') {
    router.push(href);
  }
}
