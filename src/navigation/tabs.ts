import { router, type Href } from 'expo-router';

/**
 * Switches the tab. The detail pages share one stack with the tabs, so the stack is first reset to the home
 * page and the target tab put on top. Back on a tab root thus leads to Home.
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
