package expo.modules.livefollow

import android.app.NotificationManager
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.provider.Settings

/**
 * Samsung zeigt Live Updates fremder Apps nur in der Now Bar, wenn die App auf Samsungs Allowlist steht oder der Nutzer
 * in den Entwickleroptionen "Live notifications for all apps" eingeschaltet hat. Sonst bleibt es eine normale
 * Benachrichtigung, obwohl Android sie als Live Update akzeptiert.
 *
 * Die einzige andere Tür ist das undokumentierte Extra "android.ongoingActivityNoti.automation": SystemUI lässt die
 * Benachrichtigung dann an der Allowlist vorbei, zeigt sie aber unter "Gemini Intelligence" (Name und Logo), weil der
 * Weg für Gemini Automationen gedacht ist. Deshalb nur, wenn die Entwickleroptionen aus sind und der Nutzer den
 * sauberen Weg also gar nicht ohne Umweg gehen kann.
 */
object SamsungNowBar {
    enum class Mode(val js: String) {
        // Kein Samsung oder unter Android 16: nichts Besonderes, das System entscheidet.
        NONE("none"),

        // Die Entwickleroption ist an: Now Bar mit dem eigenen Namen, ohne Extra.
        ALL_APPS("allApps"),

        // Entwickleroptionen sind an, die Option selbst ist aus oder nicht lesbar: auf die Einstellung verweisen.
        NEEDS_SETTING("needsSetting"),

        // Entwickleroptionen sind aus: Now Bar über den Automation Weg (erscheint als Gemini).
        AUTOMATION("automation"),
    }

    // Schlüssel der Entwickleroption "Live notifications for all apps" (Settings.Secure, 1 = an). Nicht dokumentiert.
    private const val KEY_ALL_APPS = "enable_notification_nowbar_test"

    // Name des Eintrags in der Liste der Entwickleroptionen (aus sec_development_settings.xml der Samsung Einstellungen).
    // Er ist nicht derselbe wie der gespeicherte Wert oben, nur dieser Name wird beim Sprung gefunden.
    private const val PREFERENCE_KEY_ALL_APPS = "notification_nowbar_test"
    private const val EXTRA_AUTOMATION = "android.ongoingActivityNoti.automation"
    private const val EXTRA_AUTOMATION_PACKAGE = "android.ongoingActivityNoti.automationPackage"

    // Die Android Einstellungen springen mit diesem Extra zu einem Eintrag und heben ihn hervor (wie die Suche).
    private const val EXTRA_FRAGMENT_ARG_KEY = ":settings:fragment_args_key"
    private const val EXTRA_SHOW_FRAGMENT_ARGS = ":settings:show_fragment_args"

    private fun isSamsung() = Build.MANUFACTURER.equals("samsung", ignoreCase = true)

    /** true/false, wenn lesbar. null, wenn es den Schlüssel nicht gibt oder Android das Lesen verweigert. */
    private fun allAppsEnabled(context: Context): Boolean? =
        try {
            when (Settings.Secure.getInt(context.contentResolver, KEY_ALL_APPS, -1)) {
                1 -> true
                0 -> false
                else -> null
            }
        } catch (error: SecurityException) {
            // Ab targetSdk 31 darf eine App versteckte Einstellungen nicht immer lesen.
            null
        }

    private fun developerOptionsEnabled(context: Context): Boolean =
        Settings.Global.getInt(context.contentResolver, Settings.Global.DEVELOPMENT_SETTINGS_ENABLED, 0) == 1

    private fun canPostPromoted(context: Context): Boolean =
        Build.VERSION.SDK_INT >= Build.VERSION_CODES.BAKLAVA &&
            context.getSystemService(NotificationManager::class.java)?.canPostPromotedNotifications() == true

    fun mode(context: Context): Mode {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.BAKLAVA || !isSamsung()) return Mode.NONE

        val allApps = allAppsEnabled(context)

        return when {
            allApps == true -> Mode.ALL_APPS
            developerOptionsEnabled(context) -> Mode.NEEDS_SETTING
            else -> Mode.AUTOMATION
        }
    }

    /** Läuft die Benachrichtigung über den Automation Weg? Dann passt die App ihr Aussehen daran an. */
    fun usesAutomation(context: Context): Boolean =
        // Hat der Nutzer Live Updates für die App abgeschaltet, gilt das auch hier.
        mode(context) == Mode.AUTOMATION && canPostPromoted(context)

    fun automationExtras(context: Context): Bundle = Bundle(2).apply {
        putBoolean(EXTRA_AUTOMATION, true)
        putString(EXTRA_AUTOMATION_PACKAGE, context.packageName)
    }

    /** Öffnet die Entwickleroptionen, möglichst gleich beim richtigen Eintrag. Ohne Entwickleroptionen die Telefoninfo. */
    fun openDeveloperOptions(context: Context) {
        val intent = if (developerOptionsEnabled(context)) {
            Intent(Settings.ACTION_APPLICATION_DEVELOPMENT_SETTINGS)
                .putExtra(EXTRA_FRAGMENT_ARG_KEY, PREFERENCE_KEY_ALL_APPS)
                .putExtra(EXTRA_SHOW_FRAGMENT_ARGS, Bundle().apply { putString(EXTRA_FRAGMENT_ARG_KEY, PREFERENCE_KEY_ALL_APPS) })
        } else {
            Intent(Settings.ACTION_DEVICE_INFO_SETTINGS)
        }

        startSettings(context, intent)
    }

    fun startSettings(context: Context, intent: Intent, fallback: Intent = Intent(Settings.ACTION_SETTINGS)) {
        try {
            context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        } catch (error: ActivityNotFoundException) {
            context.startActivity(fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        }
    }
}
