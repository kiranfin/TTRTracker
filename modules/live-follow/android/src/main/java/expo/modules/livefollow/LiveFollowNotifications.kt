package expo.modules.livefollow

import android.annotation.SuppressLint
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat

object LiveFollowNotifications {
    // Laufende Begegnungen: leise, ohne Ton, aktualisiert sich an Ort und Stelle.
    const val CHANNEL_LIVE = "live"

    // Endstand: dieselbe Gruppe wie die Spielbenachrichtigungen der App (Kanal von expo-notifications).
    const val CHANNEL_FINISHED = "matches"

    private const val DEFAULT_ACCENT = 0xFF2563EB.toInt()

    // Tipp auf die Benachrichtigung: Aktion und Extra mit dem Link der Spielseite (siehe openIntent)
    const val ACTION_OPEN = "expo.modules.livefollow.OPEN"
    const val EXTRA_OPEN_LINK = "expo.modules.livefollow.OPEN_LINK"

    // Unterschiedliche ID Bereiche für die laufende und die Endstand Benachrichtigung einer Begegnung.
    fun ongoingId(meetingId: String) = (meetingId.hashCode() and 0x3fffffff) * 2

    fun finishedId(meetingId: String) = ongoingId(meetingId) + 1

    private fun parseColor(value: String, fallback: Int): Int =
        try {
            Color.parseColor(value)
        } catch (error: IllegalArgumentException) {
            fallback
        }

    private fun smallIcon(context: Context): Int {
        // Das Symbol, das das expo-notifications Plugin in die App legt, sonst das Symbol der App.
        val icon = context.resources.getIdentifier("notification_icon", "drawable", context.packageName)

        return if (icon != 0) icon else context.applicationInfo.icon
    }

    private fun appName(context: Context): String =
        context.applicationInfo.loadLabel(context.packageManager).toString()

    // Das App Symbol als großes Bild, für den Samsung Automation Weg (dort fehlt sonst jedes Zeichen der App).
    // Einmal gezeichnet reicht, die Benachrichtigung wird alle paar Sekunden neu gebaut.
    @Volatile
    private var cachedAppIcon: Bitmap? = null

    private fun appIcon(context: Context): Bitmap? =
        cachedAppIcon ?: try {
            val drawable = context.packageManager.getApplicationIcon(context.packageName)
            val size = (64 * context.resources.displayMetrics.density).toInt().coerceAtLeast(1)
            val bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
            drawable.setBounds(0, 0, size, size)
            drawable.draw(Canvas(bitmap))
            bitmap.also { cachedAppIcon = it }
        } catch (error: Exception) {
            null
        }

    private fun ensureChannel(context: Context, id: String, name: String) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return

        val manager = context.getSystemService(NotificationManager::class.java) ?: return

        // Gibt es den Kanal schon (auch von expo-notifications), ändert das nichts.
        if (manager.getNotificationChannel(id) != null) return

        val channel = NotificationChannel(id, name.ifBlank { id }, NotificationManager.IMPORTANCE_DEFAULT)
        channel.setSound(null, null)
        channel.enableVibration(false)
        manager.createNotificationChannel(channel)
    }

    // Der Tipp startet die App direkt (ohne Link) und gibt das Ziel als Extra mit. JS navigiert dann selbst dorthin,
    // wie bei den übrigen Benachrichtigungen der App (LiveFollowModule, Event onOpenRequested).
    // Eigene Aktion statt MAIN: sonst holt Android bei laufender App nur die Aufgabe nach vorn, ohne onNewIntent.
    private fun openIntent(context: Context, data: FollowData): PendingIntent {
        val launch = context.packageManager.getLaunchIntentForPackage(context.packageName)
        val intent = Intent(ACTION_OPEN)
            .setPackage(context.packageName)
            .apply { launch?.component?.let { component = it } }
            .putExtra(EXTRA_OPEN_LINK, data.deepLink)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)

        return PendingIntent.getActivity(
            context,
            ongoingId(data.meetingId),
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
    }

    // Beenden und Wegwischen sind dieselbe Aktion: weggewischt heißt beenden, nicht erneut zeigen.
    private fun stopIntent(context: Context, meetingId: String, requestOffset: Int): PendingIntent {
        val intent = Intent(context, LiveFollowService::class.java)
            .setAction(LiveFollowService.ACTION_STOP)
            .putExtra(LiveFollowService.EXTRA_ID, meetingId)
            // Intents mit gleicher Aktion gelten als gleich, die Extras zählen nicht. Die Daten machen sie unterscheidbar.
            .setData(Uri.parse("livefollow://stop/$meetingId/$requestOffset"))

        return PendingIntent.getService(
            context,
            ongoingId(meetingId) + requestOffset,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
    }

    /** Die laufende Benachrichtigung einer verfolgten Begegnung (Live Update ab Android 16). */
    fun buildOngoing(context: Context, data: FollowData): android.app.Notification {
        ensureChannel(context, CHANNEL_LIVE, data.channelName)

        val accent = parseColor(data.accentColor, DEFAULT_ACCENT)
        val open = openIntent(context, data)

        val builder = NotificationCompat.Builder(context, CHANNEL_LIVE)
            .setSmallIcon(smallIcon(context))
            .setColor(accent)
            .setContentTitle(data.title)
            .setContentText(data.scoreText)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setShowWhen(false)
            .setCategory(NotificationCompat.CATEGORY_PROGRESS)
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            // Tippen öffnet die Begegnung, deshalb kein eigener Knopf "Öffnen". Symbole an Knöpfen zeigt Android seit
            // Version 7 im Telefon nicht mehr (nur z. B. auf der Uhr), es bleibt also ein Textknopf, erst aufgeklappt sichtbar.
            .setContentIntent(open)
            .setDeleteIntent(stopIntent(context, data.meetingId, 2))
            .addAction(android.R.drawable.ic_menu_close_clear_cancel, data.stopLabel.ifBlank { "Stop" }, stopIntent(context, data.meetingId, 1))
            .setRequestPromotedOngoing(true)

        // Über den Samsung Automation Weg steht im Kopf "Gemini Intelligence", deshalb der App Name direkt dahinter.
        val automation = SamsungNowBar.usesAutomation(context)
        val subText = if (automation) listOf(appName(context), data.subText).filter { it.isNotBlank() }.joinToString(" · ") else data.subText

        if (subText.isNotBlank()) builder.setSubText(subText)
        if (data.shortText.isNotBlank()) builder.setShortCriticalText(data.shortText)

        // Keine Leiste: Vereine und Stand stehen im Titel. Aufgeklappt kommen laufende und zuletzt entschiedene Spiele
        // dazu. BigTextStyle ersetzt aufgeklappt die zweite Zeile, deshalb steht sie dort noch einmal vorn.
        if (data.detailText.isNotBlank()) {
            val bigText = listOf(data.scoreText, data.detailText).filter { it.isNotBlank() }.joinToString("\n")
            builder.setStyle(NotificationCompat.BigTextStyle().bigText(bigText))
        }

        if (automation) {
            // Samsung zeigt hier Gemini als Absender. Name und Logo der App wenigstens im Inhalt, damit klar ist, woher sie kommt.
            builder.addExtras(SamsungNowBar.automationExtras(context))
            appIcon(context)?.let { builder.setLargeIcon(it) }
        }

        return builder.build()
    }

    /** Der Endstand: eine normale, wegwischbare Benachrichtigung. */
    fun buildFinished(context: Context, data: FollowData): android.app.Notification {
        ensureChannel(context, CHANNEL_FINISHED, data.finishedChannelName)

        return NotificationCompat.Builder(context, CHANNEL_FINISHED)
            .setSmallIcon(smallIcon(context))
            .setColor(parseColor(data.accentColor, DEFAULT_ACCENT))
            .setContentTitle(data.title)
            .setContentText(data.scoreText)
            .setSubText(data.subText.ifBlank { null })
            .setAutoCancel(true)
            .setOnlyAlertOnce(true)
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setContentIntent(openIntent(context, data))
            .build()
    }

    /** Platzhalter, falls der Dienst gestartet wurde, die Begegnung aber schon wieder beendet ist. */
    fun buildPlaceholder(context: Context): android.app.Notification {
        ensureChannel(context, CHANNEL_LIVE, "")

        return NotificationCompat.Builder(context, CHANNEL_LIVE)
            .setSmallIcon(smallIcon(context))
            .setOngoing(true)
            .build()
    }

    @SuppressLint("MissingPermission")
    fun post(context: Context, id: Int, notification: android.app.Notification) {
        try {
            NotificationManagerCompat.from(context).notify(id, notification)
        } catch (error: SecurityException) {
            // Ohne Berechtigung zeigt das System die Benachrichtigung nicht, der Dienst läuft trotzdem.
        }
    }

    fun cancel(context: Context, id: Int) {
        NotificationManagerCompat.from(context).cancel(id)
    }
}
