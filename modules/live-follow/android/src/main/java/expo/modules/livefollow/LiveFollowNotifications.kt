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
    private const val LOST_COLOR = 0xFFD64545.toInt()
    private const val OPEN_COLOR = 0xFF9AA3B2.toInt()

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

    private fun openIntent(context: Context, data: FollowData): PendingIntent {
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(data.deepLink))
            .setPackage(context.packageName)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)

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
            .setContentIntent(open)
            .setDeleteIntent(stopIntent(context, data.meetingId, 2))
            .addAction(0, data.openLabel.ifBlank { "Open" }, open)
            .addAction(0, data.stopLabel.ifBlank { "Stop" }, stopIntent(context, data.meetingId, 1))
            .setRequestPromotedOngoing(true)

        // Über den Samsung Automation Weg steht im Kopf "Gemini Intelligence", deshalb der App Name direkt dahinter.
        val automation = SamsungNowBar.usesAutomation(context)
        val subText = if (automation) listOf(appName(context), data.subText).filter { it.isNotBlank() }.joinToString(" · ") else data.subText

        if (subText.isNotBlank()) builder.setSubText(subText)
        if (data.shortText.isNotBlank()) builder.setShortCriticalText(data.shortText)

        val total = data.total
        val played = data.played.coerceIn(0, total.coerceAtLeast(0))

        if (Build.VERSION.SDK_INT >= 36 && total > 0 && data.segments.size == total) {
            // Ein Segment pro Spiel: gewonnen in der Akzentfarbe, verloren in Rot, offen in Grau.
            val segments = data.segments.map { state ->
                NotificationCompat.ProgressStyle.Segment(1).setColor(
                    when (state) {
                        "won" -> accent
                        "lost" -> LOST_COLOR
                        else -> OPEN_COLOR
                    },
                )
            }

            builder.setStyle(
                NotificationCompat.ProgressStyle()
                    .setStyledByProgress(false)
                    .setProgressSegments(segments)
                    .setProgress(played),
            )
        } else {
            if (total > 0) builder.setProgress(total, played, false)

            if (data.detailText.isNotBlank()) {
                builder.setStyle(NotificationCompat.BigTextStyle().bigText(data.detailText))
            }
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
