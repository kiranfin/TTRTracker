import type { ChangelogRelease } from './types';

// Das Changelog der App, neueste Version zuerst. Claude hält es bei jeder Entwicklung aktuell.
// Regeln: nur größere Features ausführlich, Fixes und Designänderungen kurz und zusammengefasst.
// Die Version muss zur `version` in app.config.js passen, sonst zeigt das "Was ist neu" Fenster nichts.
// `date` bleibt leer, solange die Version noch nicht veröffentlicht ist.
export const CHANGELOG: ChangelogRelease[] = [
  {
    version: '0.6.0',
    date: '',
    items: [
      {
        type: 'new',
        de: 'Live verfolgen: Laufende Spiele per Knopf verfolgen, der Stand erscheint in einer Benachrichtigung und auf Samsung in der Now Bar.',
        en: 'Live follow: follow running matches with one tap, the score shows in a notification and in the Now Bar on Samsung.',
      },
      {
        type: 'new',
        de: 'Homescreen Widgets: TTR, Nächstes Spiel, Kombi, Saisonbilanz, TTR Ziel, Tabelle und Schnellzugriff.',
        en: 'Home screen widgets: TTR, next match, combo, season record, TTR goal, table and shortcuts.',
      },
      {
        type: 'new',
        de: 'Spielerinnerungen zu mehreren Zeitpunkten, direkt mit "Live verfolgen" aus der Erinnerung oder dem Widget.',
        en: 'Match reminders at several times, with "Live follow" right from the reminder or the widget.',
      },
      {
        type: 'new',
        de: 'Eigenes TTR Ziel in den Einstellungen.',
        en: 'Set your own TTR goal in the settings.',
      },
      {
        type: 'new',
        de: 'Neuigkeiten in den Einstellungen und ein kurzer Überblick nach jedem Update.',
        en: 'What\'s new in the settings and a short overview after every update.',
      },
      {
        type: 'improved',
        de: 'Live Stände laden schneller und schonen das Datenlimit.',
        en: 'Live scores load faster and use less of the data limit.',
      },
      {
        type: 'fixed',
        de: 'Live Updates im Hintergrund blieben manchmal stehen.',
        en: 'Live updates in the background sometimes stopped.',
      },
    ],
  },
  {
    version: '0.5.1',
    date: '2026-12-03',
    items: [
      {
        type: 'new',
        de: 'Benachrichtigungen für neue TTR Punkte, Q-TTR, Spielerinnerungen und verlegte Spiele.',
        en: 'Notifications for new TTR points, Q-TTR, match reminders and rescheduled matches.',
      },
      {
        type: 'new',
        de: 'Andro Rangliste mit eigener Platzierung und Rang Abzeichen im Profil.',
        en: 'Andro ranking with your own placement and a rank badge on the profile.',
      },
      {
        type: 'design',
        de: 'Neue Willkommensseite und überarbeitete Rangliste.',
        en: 'New welcome page and reworked ranking screen.',
      },
      {
        type: 'fixed',
        de: 'Leere Seiten beim Scrollen auf Android.',
        en: 'Blank screens while scrolling on Android.',
      },
    ],
  },
  {
    version: '0.5.0',
    date: '2026-12-02',
    items: [
      {
        type: 'new',
        de: 'Spieler und Spiele teilen, dazu haptisches Feedback.',
        en: 'Share players and matches, plus haptic feedback.',
      },
      {
        type: 'new',
        de: 'Zum Aktualisieren nach unten ziehen auf Detail- und Übersichtsseiten.',
        en: 'Pull to refresh on detail and overview screens.',
      },
      {
        type: 'new',
        de: 'Adressen, Telefonnummern und E-Mails direkt öffnen, Spielernamen führen zum Profil.',
        en: 'Open addresses, phone numbers and emails directly, player names lead to the profile.',
      },
      {
        type: 'improved',
        de: 'Zurück führt immer zur vorigen Seite und der Suchtext bleibt beim Tabwechsel erhalten.',
        en: 'Back always returns to the previous page and the search text stays when switching tabs.',
      },
      {
        type: 'fixed',
        de: 'Mehrere Fehler bei Vereinslogos und der Navigation.',
        en: 'Several fixes for club logos and navigation.',
      },
    ],
  },
  {
    version: '0.4.2',
    date: '2026-11-21',
    items: [
      {
        type: 'new',
        de: 'Live Stände für laufende Spiele.',
        en: 'Live scores for running matches.',
      },
      {
        type: 'improved',
        de: 'Weniger Anfragen an myTischtennis, die Startseite bleibt trotzdem aktuell.',
        en: 'Fewer requests to myTischtennis while the home screen stays up to date.',
      },
      {
        type: 'design',
        de: 'Das Design folgt jetzt standardmäßig dem System.',
        en: 'The theme now follows the system by default.',
      },
    ],
  },
  {
    version: '0.4.0',
    date: '2026-11-16',
    items: [
      {
        type: 'new',
        de: 'Ein Konto ist nicht mehr nötig, beim ersten Start hilft eine Willkommensseite.',
        en: 'An account is no longer required, a welcome page helps on first start.',
      },
      {
        type: 'new',
        de: 'TTR Prognose und Rechner.',
        en: 'TTR forecast and calculator.',
      },
      {
        type: 'new',
        de: 'Vereinslogos in der ganzen App.',
        en: 'Club logos across the app.',
      },
      {
        type: 'improved',
        de: 'Gespeicherte Daten erscheinen sofort und werden im Hintergrund aktualisiert.',
        en: 'Saved data shows at once and refreshes in the background.',
      },
      {
        type: 'design',
        de: 'Komplett neues Design für alle Seiten.',
        en: 'A completely new design for every screen.',
      },
    ],
  },
];
