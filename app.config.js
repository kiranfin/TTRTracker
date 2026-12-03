const IS_DEV = process.env.APP_VARIANT === "development";

export default {
    expo: {
        name: IS_DEV ? "MyTTR Tracker Dev" : "MyTTR Tracker",
        slug: "tttracker",
        version: "0.5.1",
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
                            minHeight: "110dp",
                            targetCellWidth: 4,
                            targetCellHeight: 2,
                            maxResizeWidth: "320dp",
                            maxResizeHeight: "200dp",
                            resizeMode: "horizontal|vertical",
                            previewImage: "./assets/widgets/ttr-preview.png",
                            // Aktualisiert wird aus der App und dem Hintergrundtask, nicht vom System.
                            updatePeriodMillis: 0,
                        },
                        {
                            name: "NextMatchWidget",
                            label: "Nächstes Spiel",
                            description: "Das nächste Spiel deines Vereins.",
                            minWidth: "250dp",
                            minHeight: "40dp",
                            targetCellWidth: 4,
                            targetCellHeight: 2,
                            maxResizeWidth: "320dp",
                            maxResizeHeight: "140dp",
                            resizeMode: "horizontal|vertical",
                            previewImage: "./assets/widgets/next-match-preview.png",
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
            eas: {
                projectId: "82fe0152-f251-4543-859d-2afe28d80d5d",
            },
        },
    },
};