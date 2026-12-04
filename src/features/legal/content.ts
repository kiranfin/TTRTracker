// Rechtstexte der App. Die Texte folgen dem echten Datenfluss der App (siehe Datenschutz, Abschnitt "Server der App").
// Platzhalter in eckigen Klammern ([NAME], [ANSCHRIFT], [E-MAIL]) müssen vor dem Release ausgefüllt werden.
// WICHTIG: Die Texte sind eine Vorlage und sollten vor dem Release rechtlich geprüft werden.

export type LegalSection = { heading: string; paragraphs: string[] };

export type LegalPage = 'imprint' | 'privacy' | 'notice';

type LegalTexts = Record<LegalPage, LegalSection[]>;

export const LEGAL_CONTENT: { de: LegalTexts; en: LegalTexts } = {
  de: {
    imprint: [
      {
        heading: 'Angaben nach § 5 DDG',
        paragraphs: ['[NAME]', '[ANSCHRIFT]'],
      },
      {
        heading: 'Kontakt',
        paragraphs: ['E-Mail: [E-MAIL]'],
      },
      {
        heading: 'Verantwortlich für den Inhalt',
        paragraphs: ['[NAME], Anschrift wie oben.'],
      },
      {
        heading: 'Hinweis',
        paragraphs: [
          'MyTTR Tracker ist ein privates Projekt ohne Gewinnabsicht und eine inoffizielle App. Sie ist nicht mit der myTischtennis GmbH oder dem Deutschen Tischtennis-Bund (DTTB) verbunden.',
        ],
      },
    ],
    privacy: [
      {
        heading: '1. Verantwortlicher',
        paragraphs: ['Verantwortlich für die Datenverarbeitung ist [NAME], [ANSCHRIFT], E-Mail: [E-MAIL].'],
      },
      {
        heading: '2. Daten auf deinem Gerät',
        paragraphs: [
          'Diese Daten liegen nur auf deinem Gerät und werden nicht an uns übertragen: dein Profil (Spieler und Verein), Favoriten, Einstellungen, ein gewähltes Hintergrundbild, der Zwischenspeicher mit zuletzt geladenen Daten und, wenn du dich bei myTischtennis anmeldest, die Anmeldung bei myTischtennis.',
          'Du kannst diese Daten jederzeit löschen, indem du die App-Daten in den Systemeinstellungen löschst oder die App deinstallierst.',
        ],
      },
      {
        heading: '3. Server der App',
        paragraphs: [
          'Die App ruft Daten über einen eigenen Server ab, der als Vermittler (Proxy) zu myTischtennis arbeitet. Dabei werden deine IP-Adresse, der Zeitpunkt, die angefragten Pfade und die Kennung des Geräts oder Kontos im Anfrageprotokoll des Servers gespeichert. Das Protokoll dient der Fehlersuche und dem Schutz vor Missbrauch. Es wird bei 20 MB rotiert und es werden höchstens 3 Dateien aufbewahrt.',
          'Öffentliche Daten von myTischtennis (Ligen, Tabellen, Spielpläne) werden auf dem Server zwischengespeichert, damit nicht jede Anfrage erneut bei myTischtennis landet. Diese Daten enthalten keine Angaben zu dir.',
          'Rechtsgrundlage ist unser berechtigtes Interesse an einem sicheren und stabilen Betrieb (Art. 6 Abs. 1 lit. f DSGVO).',
        ],
      },
      {
        heading: '4. Konto (freiwillig)',
        paragraphs: [
          'Ein Konto brauchst du nur, um deinen TTR mit anderen zu teilen oder Freigaben zu erhalten. Gespeichert werden Benutzername, Passwort (nur als Hash, nie im Klartext) und, wenn du sie angibst, deine E-Mail-Adresse für das Zurücksetzen des Passworts.',
          'Du kannst dein Konto jederzeit in der App löschen (Einstellungen, Konto, Konto löschen). Dabei werden das Konto, alle Freigaben, der hochgeladene Stand und offene Links zum Zurücksetzen des Passworts gelöscht. Rechtsgrundlage ist die Durchführung der von dir gewünschten Funktion (Art. 6 Abs. 1 lit. b DSGVO).',
        ],
      },
      {
        heading: '5. Teilen (freiwillig)',
        paragraphs: [
          'Wenn du eine Freigabe erteilst, lädt die App den Stand von TTR und Verlauf, den dein Gerät von myTischtennis geholt hat, auf den Server hoch. Die Daten werden nur an die Personen ausgeliefert, denen du eine Freigabe gegeben hast. Mit der letzten widerrufenen oder abgelaufenen Freigabe werden sie gelöscht. Deine Anmeldedaten für myTischtennis verlassen dein Gerät nicht.',
        ],
      },
      {
        heading: '6. Benachrichtigungen, Widgets, Live verfolgen',
        paragraphs: [
          'Benachrichtigungen, Homescreen-Widgets und die Funktion Live verfolgen laufen lokal auf deinem Gerät. Es werden keine Push-Dienste von Dritten genutzt und keine Daten dafür an Dritte gegeben.',
        ],
      },
      {
        heading: '7. Kein Tracking',
        paragraphs: ['Die App enthält keine Werbung, keine Analyse- und keine Tracking-Dienste.'],
      },
      {
        heading: '8. Datenquelle myTischtennis',
        paragraphs: [
          'Die angezeigten Daten stammen von myTischtennis.de. Wenn du dich dort über die App anmeldest, gelten zusätzlich die Datenschutzhinweise von myTischtennis (www.mytischtennis.de).',
        ],
      },
      {
        heading: '9. Deine Rechte und Kontakt',
        paragraphs: [
          'Du hast das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit und Widerspruch. Außerdem kannst du dich bei einer Datenschutz-Aufsichtsbehörde beschweren.',
          'Für alle Anfragen schreib an [E-MAIL].',
        ],
      },
    ],
    notice: [
      {
        heading: 'Inoffizielle App',
        paragraphs: [
          'MyTTR Tracker ist eine inoffizielle App. Sie ist nicht mit der myTischtennis GmbH oder dem Deutschen Tischtennis-Bund (DTTB) verbunden und wird von diesen weder unterstützt noch geprüft.',
        ],
      },
      {
        heading: 'Daten ohne Gewähr',
        paragraphs: [
          'Alle Daten stammen von myTischtennis.de. Für Richtigkeit, Vollständigkeit und Aktualität wird keine Gewähr übernommen. Berechnungen wie die TTR-Vorhersage sind Schätzungen und können vom offiziellen Wert abweichen.',
        ],
      },
      {
        heading: 'Open Source',
        paragraphs: [
          'Die App basiert auf freier Software, unter anderem Expo und React Native sowie weiteren Open-Source-Bibliotheken. Deren Lizenzen gelten für die jeweiligen Bestandteile.',
        ],
      },
    ],
  },
  en: {
    imprint: [
      {
        heading: 'Information according to § 5 DDG',
        paragraphs: ['[NAME]', '[ANSCHRIFT]'],
      },
      {
        heading: 'Contact',
        paragraphs: ['Email: [E-MAIL]'],
      },
      {
        heading: 'Responsible for the content',
        paragraphs: ['[NAME], address as above.'],
      },
      {
        heading: 'Note',
        paragraphs: [
          'MyTTR Tracker is a private non-profit project and an unofficial app. It is not affiliated with myTischtennis GmbH or the German Table Tennis Association (DTTB).',
        ],
      },
    ],
    privacy: [
      {
        heading: '1. Controller',
        paragraphs: ['The controller for data processing is [NAME], [ANSCHRIFT], email: [E-MAIL].'],
      },
      {
        heading: '2. Data on your device',
        paragraphs: [
          'This data stays on your device and is not sent to us: your profile (player and club), favorites, settings, a chosen background image, the cache of recently loaded data and, if you log in to myTischtennis, that login.',
          'You can delete this data at any time by clearing the app data in the system settings or by uninstalling the app.',
        ],
      },
      {
        heading: '3. The app server',
        paragraphs: [
          'The app loads data through its own server, which works as a proxy to myTischtennis. The server request log stores your IP address, the time, the requested paths and the identifier of the device or account. The log is used for troubleshooting and abuse protection. It is rotated at 20 MB and at most 3 files are kept.',
          'Public data from myTischtennis (leagues, tables, schedules) is cached on the server so that not every request reaches myTischtennis again. This data contains nothing about you.',
          'The legal basis is our legitimate interest in secure and stable operation (Art. 6(1)(f) GDPR).',
        ],
      },
      {
        heading: '4. Account (optional)',
        paragraphs: [
          'You only need an account to share your TTR with others or to receive shares. We store your username, your password (as a hash only, never in plain text) and, if you give one, your email address for resetting the password.',
          'You can delete your account in the app at any time (Settings, Account, Delete account). This deletes the account, all shares, the uploaded data and open password reset links. The legal basis is performing the function you asked for (Art. 6(1)(b) GDPR).',
        ],
      },
      {
        heading: '5. Sharing (optional)',
        paragraphs: [
          'When you create a share, the app uploads the TTR and history data your device fetched from myTischtennis to the server. It is only delivered to the people you shared with. It is deleted with the last revoked or expired share. Your myTischtennis login never leaves your device.',
        ],
      },
      {
        heading: '6. Notifications, widgets, live follow',
        paragraphs: [
          'Notifications, home screen widgets and live follow run locally on your device. No third party push services are used and no data is passed on for them.',
        ],
      },
      {
        heading: '7. No tracking',
        paragraphs: ['The app contains no advertising, no analytics and no tracking services.'],
      },
      {
        heading: '8. Data source myTischtennis',
        paragraphs: [
          'The data shown comes from myTischtennis.de. If you log in there through the app, the privacy policy of myTischtennis (www.mytischtennis.de) applies as well.',
        ],
      },
      {
        heading: '9. Your rights and contact',
        paragraphs: [
          'You have the right to access, rectification, erasure, restriction of processing, data portability and objection. You can also complain to a data protection authority.',
          'For any request write to [E-MAIL].',
        ],
      },
    ],
    notice: [
      {
        heading: 'Unofficial app',
        paragraphs: [
          'MyTTR Tracker is an unofficial app. It is not affiliated with myTischtennis GmbH or the German Table Tennis Association (DTTB) and is neither supported nor reviewed by them.',
        ],
      },
      {
        heading: 'Data without warranty',
        paragraphs: [
          'All data comes from myTischtennis.de. No warranty is given for correctness, completeness or timeliness. Calculations such as the TTR forecast are estimates and can differ from the official value.',
        ],
      },
      {
        heading: 'Open source',
        paragraphs: [
          'The app is built on free software, including Expo and React Native and other open source libraries. Their licenses apply to the respective parts.',
        ],
      },
    ],
  },
};
