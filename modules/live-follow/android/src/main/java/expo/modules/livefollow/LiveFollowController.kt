package expo.modules.livefollow

import android.content.Context
import android.content.Intent
import androidx.core.content.ContextCompat

/** Die Abläufe, die Modul (JS) und Dienst (Benachrichtigungsaktionen) gemeinsam brauchen. */
object LiveFollowController {
    /** Merkt die Begegnung vor und startet den Dienst. false, wenn das System den Start verweigert (z. B. im Hintergrund). */
    fun start(context: Context, data: FollowData): Boolean {
        LiveFollowRegistry.put(data)

        val intent = Intent(context, LiveFollowService::class.java)
            .setAction(LiveFollowService.ACTION_START)
            .putExtra(LiveFollowService.EXTRA_ID, data.meetingId)

        return try {
            ContextCompat.startForegroundService(context, intent)
            true
        } catch (error: IllegalStateException) {
            // ForegroundServiceStartNotAllowedException: Start aus dem Hintergrund
            LiveFollowRegistry.remove(data.meetingId)
            false
        } catch (error: SecurityException) {
            LiveFollowRegistry.remove(data.meetingId)
            false
        }
    }

    /** Neuer Stand für eine verfolgte Begegnung. Beendete oder nie gestartete werden nicht wieder gezeigt. */
    fun update(context: Context, data: FollowData) {
        if (!LiveFollowRegistry.contains(data.meetingId)) return

        LiveFollowRegistry.put(data)
        LiveFollowNotifications.post(
            context,
            LiveFollowNotifications.ongoingId(data.meetingId),
            LiveFollowNotifications.buildOngoing(context, data),
        )
    }

    /** Die Begegnung ist zu Ende: die laufende Benachrichtigung weicht dem Endstand. */
    fun finish(context: Context, data: FollowData) {
        LiveFollowRegistry.remove(data.meetingId)
        removeOngoing(context, data.meetingId)

        LiveFollowNotifications.post(
            context,
            LiveFollowNotifications.finishedId(data.meetingId),
            LiveFollowNotifications.buildFinished(context, data),
        )
    }

    /** Beendet das Verfolgen einer Begegnung. notifyJs: JS soll davon erfahren (Beenden kam aus der Benachrichtigung). */
    fun stop(context: Context, meetingId: String, notifyJs: Boolean) {
        val removed = LiveFollowRegistry.remove(meetingId)

        removeOngoing(context, meetingId)

        if (removed != null && notifyJs) LiveFollowModule.emitStopRequested(meetingId)
    }

    fun stopAll(context: Context) {
        val ids = LiveFollowRegistry.ids()

        ids.forEach { LiveFollowRegistry.remove(it) }
        LiveFollowService.instance?.refreshForeground()
        ids.forEach { LiveFollowNotifications.cancel(context, LiveFollowNotifications.ongoingId(it)) }
    }

    private fun removeOngoing(context: Context, meetingId: String) {
        // Erst den Dienst auf eine andere Benachrichtigung wechseln lassen, dann löschen.
        LiveFollowService.instance?.refreshForeground()
        LiveFollowNotifications.cancel(context, LiveFollowNotifications.ongoingId(meetingId))
    }
}
