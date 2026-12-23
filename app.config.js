const IS_DEV = process.env.APP_VARIANT === "development";

// Tag des Builds (YYYY-MM-DD). Die App zeigt ihn im Changelog, für jede Version ohne eingetragenes Datum bis zur installierten.
const now = new Date();
const BUILD_DATE = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((part) => String(part).padStart(2, "0"))
    .join("-");

const VERSION = "1.1.1";

/** Android refuses to install a build over one with a higher version code, so it grows with the version: 0.28.4 is 28004. */
function androidVersionCode(version) {
    const [major, minor, patch] = version.split(".").map(Number);
    return major * 1_000_000 + minor * 1_000 + patch;
}

export default {
    expo: {
        name: IS_DEV ? "MyTTR Tracker Dev" : "MyTTR Tracker",
        slug: "tttracker",
        version: VERSION,
        orientation: "portrait",
        icon: "./assets/images/icon.png",
        scheme: IS_DEV ? "tttracker-dev" : "tttracker",
        userInterfaceStyle: "automatic",
        newArchEnabled: true,

        ios: {
            supportsTablet: true,
            bundleIdentifier: IS_DEV
                ? "com.kiranfin.tttracker.dev"
                : "com.kiranfin.tttracker",
        },

        android: {
            versionCode: androidVersionCode(VERSION),
            adaptiveIcon: {
                foregroundImage: "./assets/images/icon.png",
                backgroundColor: "#082255",
            },
            edgeToEdgeEnabled: true,
            predictiveBackGestureEnabled: false,
            package: IS_DEV
                ? "com.kiranfin.tttracker.dev"
                : "com.kiranfin.tttracker",
        },

        web: {
            output: "static",
            favicon: "./assets/images/favicon.png",
        },

        plugins: [
            "expo-router",
            [
                "expo-calendar",
                {
                    calendarPermission: "Die App trägt die Spiele deiner Mannschaft in deinen Kalender ein.",
                    // Erinnerungen nutzt die App nicht
                    remindersPermission: false,
                },
            ],
            [
                "expo-splash-screen",
                {
                    image: "./assets/images/android-icon-foreground.png",
                    imageWidth: 200,
                    resizeMode: "contain",
                    backgroundColor: "#0041B6",
                    dark: {
                        backgroundColor: "#082255",
                    },
                },
            ],
            "expo-secure-store",
            [
                "expo-notifications",
                {
                    icon: "./assets/images/android-icon-monochrome.png",
                    color: "#0041B6",
                },
            ],
            "expo-background-task",
            [
                "react-native-android-widget",
                {
                    // Die Namen müssen zu src/features/widget/names.ts passen.
                    widgets: [
                        {
                            name: "TtrWidget",
                            label: "TTR",
                            description: "Dein TTR-Wert mit Verlauf und letzten Spielen.",
                            minWidth: "110dp",
                            minHeight: "40dp",
                            targetCellWidth: 4,
                            targetCellHeight: 2,
                            maxResizeWidth: "400dp",
                            maxResizeHeight: "400dp",
                            resizeMode: "horizontal|vertical",
                            previewImage: "./assets/widgets/ttr-preview.png",
                            // Aktualisiert wird aus der App und dem Hintergrundtask, nicht vom System.
                            updatePeriodMillis: 0,
                        },
                        {
                            name: "NextMatchWidget",
                            label: "Nächstes Spiel",
                            description: "Das nächste Spiel deines Vereins.",
                            minWidth: "110dp",
                            minHeight: "40dp",
                            targetCellWidth: 4,
                            targetCellHeight: 2,
                            maxResizeWidth: "400dp",
                            maxResizeHeight: "400dp",
                            resizeMode: "horizontal|vertical",
                            previewImage: "./assets/widgets/next-match-preview.png",
                            updatePeriodMillis: 0,
                        },
                        // Noch ohne Vorschaubild für die Auswahl: Kombi, Saisonbilanz, TTR Ziel, Tabelle, Schnellzugriff, Favoriten.
                        // Die Bilder entstehen als Screenshot der Vorschau (Route /widget-preview, Größe 4x2, hell) auf dem Gerät,
                        // als PNG 600x300 nach assets/widgets/<name>-preview.png, dann hier `previewImage` setzen.
                        {
                            name: "ComboWidget",
                            label: "TTR und Spiel",
                            description: "Dein TTR und das nächste Spiel in einem Widget.",
                            minWidth: "180dp",
                            minHeight: "40dp",
                            targetCellWidth: 4,
                            targetCellHeight: 2,
                            maxResizeWidth: "400dp",
                            maxResizeHeight: "300dp",
                            resizeMode: "horizontal|vertical",
                            updatePeriodMillis: 0,
                        },
                        {
                            name: "SeasonWidget",
                            label: "Saisonbilanz",
                            description: "Deine Einzel der laufenden Saison.",
                            minWidth: "110dp",
                            minHeight: "40dp",
                            targetCellWidth: 2,
                            targetCellHeight: 2,
                            maxResizeWidth: "400dp",
                            maxResizeHeight: "200dp",
                            resizeMode: "horizontal|vertical",
                            updatePeriodMillis: 0,
                        },
                        {
                            name: "GoalWidget",
                            label: "TTR Ziel",
                            description: "Dein Fortschritt zum TTR-Ziel aus den Einstellungen.",
                            minWidth: "110dp",
                            minHeight: "40dp",
                            targetCellWidth: 2,
                            targetCellHeight: 2,
                            maxResizeWidth: "400dp",
                            maxResizeHeight: "200dp",
                            resizeMode: "horizontal|vertical",
                            updatePeriodMillis: 0,
                        },
                        {
                            name: "TableWidget",
                            label: "Tabelle",
                            description: "Die Tabelle einer Mannschaft deines Vereins.",
                            minWidth: "110dp",
                            minHeight: "40dp",
                            targetCellWidth: 4,
                            targetCellHeight: 2,
                            maxResizeWidth: "400dp",
                            maxResizeHeight: "400dp",
                            resizeMode: "horizontal|vertical",
                            // Die Mannschaft muss beim Hinzufügen gewählt werden, später lang drücken, Einstellungen.
                            widgetFeatures: "reconfigurable",
                            updatePeriodMillis: 0,
                        },
                        {
                            name: "ShortcutsWidget",
                            label: "Schnellzugriff",
                            description: "Kacheln für Suche, Profil, Verein und mehr.",
                            minWidth: "110dp",
                            minHeight: "40dp",
                            targetCellWidth: 4,
                            targetCellHeight: 1,
                            maxResizeWidth: "400dp",
                            maxResizeHeight: "300dp",
                            resizeMode: "horizontal|vertical",
                            // Ohne Auswahl gelten Suche, Profil, Verein und Rechner.
                            widgetFeatures: "reconfigurable|configuration_optional",
                            updatePeriodMillis: 0,
                        },
                        {
                            name: "FavoritesWidget",
                            label: "Favoriten",
                            description: "Deine favorisierten Spieler mit TTR, nach Wert sortiert.",
                            minWidth: "110dp",
                            minHeight: "40dp",
                            targetCellWidth: 4,
                            targetCellHeight: 2,
                            maxResizeWidth: "400dp",
                            maxResizeHeight: "400dp",
                            resizeMode: "horizontal|vertical",
                            // Ohne Auswahl zeigt das Widget alle Favoriten.
                            widgetFeatures: "reconfigurable|configuration_optional",
                            updatePeriodMillis: 0,
                        },
                    ],
                },
            ],
            [
                "expo-contacts",
                {
                    contactsPermission:
                        "TT-Tracker speichert Vereinskontakte nur, wenn du das auswählst.",
                },
            ],
        ],

        experiments: {
            typedRoutes: true,
            reactCompiler: true,
        },

        extra: {
            router: {},
            buildDate: BUILD_DATE,
            eas: {
                projectId: "82fe0152-f251-4543-859d-2afe28d80d5d",
            },
        },
    },
};