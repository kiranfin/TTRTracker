export const MYTT_BASE_URL = 'https://www.mytischtennis.de';

// /login redirects to "/?status=unauthenticated" without a session. There the login is a dialog on the home
// page, the form sends by POST to /login and afterwards it goes to the target page (e.g. /community).
export const MYTT_LOGIN_URL = `${MYTT_BASE_URL}/login?next=%2F`;

// The modal login dialog sets pointer-events: none on the body, the cookie banner inherits it and cannot be tapped. The banner is made usable again, the decision stays with the user.
// A MutationObserver restores the style in case the page replaces the head while building up.
export const CONSENT_BANNER_FIX_SCRIPT = `
(function () {
  var css = '#cmpbox, #cmpbox *, #cmpwrapper, #cmpwrapper * { pointer-events: auto !important; }';
  function ensure() {
    if (document.getElementById('tt-cmp-fix')) return;
    var style = document.createElement('style');
    style.id = 'tt-cmp-fix';
    style.textContent = css;
    (document.head || document.documentElement).appendChild(style);
  }
  ensure();
  new MutationObserver(ensure).observe(document.documentElement, { childList: true, subtree: true });
})();
true;
`;

// On these pages one is not logged in yet, even if the login has already been left.
const AUTH_PATH_PREFIXES = ['/login', '/register', '/registrierung', '/passwort', '/password', '/forgot'];

type CookieValue = {
  name?: string;
  value?: string;
};

export function cookiesToHeader(cookies: Record<string, CookieValue>) {
  return Object.entries(cookies)
      .filter(([, cookie]) => cookie?.value)
      .map(([key, cookie]) => `${cookie.name || key}=${cookie.value}`)
      .join('; ');
}

// Path of the URL if it belongs to myTischtennis, otherwise null (e.g. redirect to a login provider).
export function getMyttPath(url: string) {
  const match = /^https?:\/\/(?:www\.)?mytischtennis\.de(\/[^?#]*)?/i.exec(url);

  if (!match) return null;

  return (match[1] ?? '/').toLowerCase();
}

// The home page with this status shows the login dialog.
export function hasUnauthenticatedStatus(url: string) {
  return /[?&]status=unauthenticated(?:&|#|$)/i.test(url);
}

export function isAuthPath(path: string) {
  return AUTH_PATH_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`) || path.startsWith(`${prefix}-`));
}
