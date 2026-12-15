import type { ChangelogRelease } from './types';

// The changelog of the app, newest version first. Claude keeps it current with every change.
// Rules: short bullets, no full sentences. Bigger features one by one, fixes and design summarized briefly.
// The version must match `version` in app.config.js, otherwise the "What's new" window shows nothing.
// `date` stays empty while the version is not released. Every build shows its own build tag for all undated
// versions up to the installed one, so nothing released reads "In Arbeit"; a real date, once entered, always wins.
export const CHANGELOG: ChangelogRelease[] = [
  {
    version: '1.1.1',
    date: '',
    items: [
      {
        type: 'improved',
        de: 'Changelog: Änderungen nach Neu, Verbessert und Bug Fixes zusammengefasst',
        en: 'Changelog: changes grouped into New, Improved and Bug fixes',
      },
      {
        type: 'fixed',
        de: 'Legende der Tabelle (Aufstieg, Abstieg) hat unten wieder Abstand',
        en: 'Table legend (promotion, relegation) has space at the bottom again',
      },
      {
        type: 'design',
        de: 'Spielpläne und nächstes Spiel: Mannschaften vorne, Datum und Uhrzeit dezenter',
        en: 'Schedules and next match: teams first, date and time more subtle',
      },
      {
        type: 'design',
        de: 'Spielbericht: Live verfolgen und In Kalender nebeneinander',
        en: 'Match report: Follow live and Add to calendar side by side',
      },
      {
        type: 'design',
        de: 'Anzeigetafeln und Widgets heller, nur noch mit einem Hauch Akzentfarbe',
        en: 'Scoreboards and widgets lighter, with just a hint of your accent color',
      },
    ],
  },
  {
    version: '1.1.0',
    date: '',
    items: [
      {
        type: 'design',
        de: 'Neues Design: Anzeigetafel, abgestimmte Farben',
        en: 'New design: scoreboard, tuned colors',
      },
      {
        type: 'design',
        de: 'Anzeigetafeln und Widgets in deiner Akzentfarbe, auf der Startseite mit Fortschritt zum TTR Ziel',
        en: 'Scoreboards and widgets in your accent color, on the home screen with progress to your TTR goal',
      },
      {
        type: 'design',
        de: 'Spielbericht mit Verlauf aller Spiele, Ergebnisse mit Pokal und hervorgehobenem Sieger',
        en: 'Match report with a timeline of all matches, results with a trophy and the winner highlighted',
      },
      {
        type: 'fixed',
        de: 'Lange Plätze in der Andro Rangliste und auf der Ligen Seite werden nicht mehr abgeschnitten',
        en: 'Long places in the Andro ranking and on the leagues page are no longer cut off',
      },
      {
        type: 'design',
        de: 'Mannschaft: Spieler, Spiele, Offen und Bilanz im getönten Streifen mit kleinen Balken, ein Tipp öffnet den passenden Tab; Bilanzen Übersicht schlichter mit Trennlinien',
        en: 'Team: players, games, open and record in a tinted strip with small bars, a tap opens the matching tab; simpler balances overview with dividers',
      },
      {
        type: 'design',
        de: 'Offene Spiele in Spielplänen mit Datumsblock wie auf der Startseite',
        en: 'Open matches in schedules with a date block like on the home screen',
      },
      {
        type: 'design',
        de: 'Spielerprofil: neues TTR Widget mit Abstand zu Q-TTR und Bestwert und Bilanzbalken, Vergleichen oben neben Teilen',
        en: 'Player profile: new TTR widget with the distance to Q-TTR and best value and a record bar, compare next to share',
      },
      {
        type: 'design',
        de: 'Ligen: Andro Rangliste als Karte in deiner Akzentfarbe, dein Platz in Deutschland groß',
        en: 'Leagues: Andro ranking as a card in your accent color, your place in Germany shown big',
      },
      {
        type: 'design',
        de: 'Weichere Textfarbe, vor allem im dunklen Design',
        en: 'Softer text color, especially in the dark theme',
      },
      {
        type: 'design',
        de: 'Deutlichere Schalter, auch im dunklen Design',
        en: 'Clearer switches, in the dark theme too',
      },
      {
        type: 'new',
        de: 'Sieben abgestimmte Akzentfarben, auf Wunsch weiter mit eigener Farbe',
        en: 'Seven tuned accent colors, still with a custom color if you like',
      },
      {
        type: 'improved',
        de: 'Einstellungen übersichtlicher in Profil, Verbindungen, Darstellung und Benachrichtigungen gegliedert',
        en: 'Settings grouped more clearly into profile, connections, appearance and notifications',
      },
      {
        type: 'design',
        de: 'Weiche Übergänge bei Tasten, Segmenten und Listen, bei reduzierter Bewegung aus',
        en: 'Smooth transitions on buttons, segments and lists, off with reduced motion',
      },
    ],
  },
  {
    version: '1.0.2',
    date: '',
    items: [
      {
        type: 'fixed',
        de: 'Abgelaufene myTischtennis Anmeldung: Warnung auf der Startseite statt leerer Werte',
        en: 'Expired myTischtennis login: warning on the home screen instead of empty values',
      },
    ],
  },
  {
    version: '1.0.1',
    date: '2026-12-06',
    items: [
      { type: 'fixed', de: 'Freigabe erstellen hängt nicht mehr', en: 'Creating a grant no longer gets stuck' },
    ],
  },
  {
    version: '1.0.0',
    date: '2026-12-04',
    items: [
      { type: 'new', de: 'Live verfolgen, auf Samsung in der Now Bar', en: 'Live follow, in the Now Bar on Samsung' },
      {
        type: 'new',
        de: 'Homescreen Widgets (TTR, Nächstes Spiel, Kombi, Saison, Ziel, Tabelle, Schnellzugriff, Favoriten)',
        en: 'Home screen widgets (TTR, next match, combo, season, goal, table, shortcuts, favorites)',
      },
      { type: 'new', de: 'Erinnerungen zu mehreren Zeitpunkten', en: 'Reminders at several times' },
      { type: 'new', de: 'TTR Ziel', en: 'TTR goal' },
      { type: 'new', de: 'Mannschaften als Favorit', en: 'Teams as favorites' },
      { type: 'new', de: 'Benachrichtigung bei Endergebnis', en: 'Notification for the final result' },
      { type: 'new', de: 'Benachrichtigungen für Favoriten Mannschaften', en: 'Notifications for favorite teams' },
      { type: 'new', de: 'Teilen mit Link', en: 'Share with a link' },
      { type: 'new', de: 'Spiele in den Kalender', en: 'Add matches to the calendar' },
      { type: 'new', de: 'Konto löschen', en: 'Delete account' },
      { type: 'new', de: 'Impressum und Datenschutz', en: 'Imprint and privacy' },
      { type: 'new', de: 'Neuigkeiten nach Updates', en: 'What\'s new after updates' },
      { type: 'design', de: 'Widgets überarbeitet', en: 'Widgets redesigned' },
      { type: 'design', de: 'Hinweisfenster im Design der App', en: 'Dialogs in the app design' },
      {
        type: 'design',
        de: 'Live Benachrichtigung übersichtlicher: Vereine mit Stand, laufende Spiele',
        en: 'Clearer live notification: clubs with the score, games in play',
      },
      { type: 'design', de: 'Eigene Icons für Vereine, Mannschaften, Spiele, TTR und Live', en: 'Custom icons for clubs, teams, matches, TTR and live' },
      { type: 'improved', de: 'Live Stände schneller und sparsamer', en: 'Faster live scores with less data' },
      {
        type: 'improved',
        de: 'Live Stand in Now Bar, Benachrichtigung, Spielseite und Spiellisten deutlich aktueller',
        en: 'Live score in the Now Bar, notification, match page and match lists much more up to date',
      },
      { type: 'improved', de: 'Verständlichere Fehlermeldungen', en: 'Clearer error messages' },
      {
        type: 'improved',
        de: 'TTR Rechner mit mehreren Gegnern und automatischem Faktor',
        en: 'TTR calculator with several opponents and an automatic factor',
      },
      { type: 'fixed', de: 'Live Updates im Hintergrund', en: 'Live updates in the background' },
      { type: 'fixed', de: 'Tipp auf die Live Benachrichtigung öffnet das Spiel', en: 'Tapping the live notification opens the match' },
      {
        type: 'fixed',
        de: 'Registrierung, Login und Passwort Reset mit klaren Fehlermeldungen statt Serverfehler',
        en: 'Registration, login and password reset with clear error messages instead of a server error',
      },
      { type: 'fixed', de: 'Passwort Reset zeigt jetzt, wenn die Mail nicht angefordert werden konnte', en: 'Password reset now shows when the email could not be requested' },
    ],
  },
  {
    version: '0.5.1',
    date: '2026-12-03',
    items: [
      {
        type: 'new',
        de: 'Benachrichtigungen (TTR, Q-TTR, Spielerinnerung, Verlegung)',
        en: 'Notifications (TTR, Q-TTR, match reminder, rescheduling)',
      },
      { type: 'new', de: 'Andro Rangliste mit Rang Abzeichen', en: 'Andro ranking with rank badge' },
      { type: 'design', de: 'Willkommensseite und Rangliste', en: 'Welcome page and ranking' },
      { type: 'fixed', de: 'Leere Seiten beim Scrollen auf Android', en: 'Blank screens while scrolling on Android' },
    ],
  },
  {
    version: '0.5.0',
    date: '2026-12-02',
    items: [
      { type: 'new', de: 'Spieler und Spiele teilen', en: 'Share players and matches' },
      { type: 'new', de: 'Zum Aktualisieren nach unten ziehen', en: 'Pull to refresh' },
      {
        type: 'new',
        de: 'Adressen, Telefon und E-Mail direkt öffnen',
        en: 'Open addresses, phone and email directly',
      },
      { type: 'new', de: 'Spielernamen führen zum Profil', en: 'Player names open the profile' },
      { type: 'improved', de: 'Zurück führt zur vorigen Seite', en: 'Back returns to the previous page' },
      { type: 'improved', de: 'Suchtext bleibt beim Tabwechsel', en: 'Search text stays across tabs' },
      { type: 'improved', de: 'Haptisches Feedback', en: 'Haptic feedback' },
      { type: 'fixed', de: 'Vereinslogos und Navigation', en: 'Club logos and navigation' },
    ],
  },
  {
    version: '0.4.2',
    date: '2026-11-21',
    items: [
      { type: 'new', de: 'Live Stände für laufende Spiele', en: 'Live scores for running matches' },
      { type: 'improved', de: 'Weniger Anfragen an myTischtennis', en: 'Fewer requests to myTischtennis' },
      { type: 'design', de: 'Design folgt standardmäßig dem System', en: 'Theme follows the system by default' },
    ],
  },
  {
    version: '0.4.0',
    date: '2026-11-16',
    items: [
      { type: 'new', de: 'Nutzung ohne Konto', en: 'Use without an account' },
      { type: 'new', de: 'Willkommensseite beim ersten Start', en: 'Welcome page on first start' },
      { type: 'new', de: 'TTR Prognose und Rechner', en: 'TTR forecast and calculator' },
      { type: 'new', de: 'Vereinslogos', en: 'Club logos' },
      {
        type: 'improved',
        de: 'Gespeicherte Daten sofort, Aktualisierung im Hintergrund',
        en: 'Saved data at once, refresh in the background',
      },
      { type: 'design', de: 'Neues Design für alle Seiten', en: 'New design for every screen' },
    ],
  },
];
