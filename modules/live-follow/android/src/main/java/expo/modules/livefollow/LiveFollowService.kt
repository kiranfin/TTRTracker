package expo.modules.livefollow

import android.app.Notification
import android.content.Intent
import android.content.pm.ServiceInfo
import android.util.Log
import android.os.Build
import android.os.Handler
import android.os.Looper
import com.facebook.react.HeadlessJsTaskService
import com.facebook.react.bridge.Arguments
import com.facebook.react.jstasks.HeadlessJsTaskConfig

/**
 * Hält die App am Leben, solange Begegnungen verfolgt werden, und startet den Headless Task "LiveFollowTask".
 * Der Task (JS) holt den Stand und meldet ihn über das Modul zurück, die Benachrichtigungen baut Kotlin.
 *
 * Die Benachrichtigung einer der verfolgten Begegnungen ist die des Dienstes (startForeground). Endet diese
 * Begegnung, wechselt der Dienst auf eine andere, sonst endet er.
 */
class LiveFollowService : HeadlessJsTaskService() {
    companion object {
        const val ACTION_START = "expo.modules.livefollow.START"
        const val ACTION_STOP = "expo.modules.livefollow.STOP"
        const val EXTRA_ID = "meetingId"
        const val TASK_KEY = "LiveFollowTask"
        private const val TAG = "LiveFollowService"

        @Volatile
        var instance: LiveFollowService? = null
    }

    // Begegnung, deren Benachrichtigung gerade an den Dienst gebunden ist
    private var foregroundId: String? = null
    private var taskStarted = false

    // Separater Android-Handler: React Native 0.81.5 plant setTimeout/setInterval über Choreographer-Frames.
    // One UI kann diese Frames im Hintergrund stoppen, während Handler.postDelayed weiterläuft.
    private val wakeHandler = Handler(Looper.getMainLooper())
    private var scheduledWake: Runnable? = null

    override fun onCreate() {
        super.onCreate()
        instance = this
    }

    override fun onDestroy() {
        cancelScheduledJsWake()
        instance = null

        // Laufende Benachrichtigungen lassen sich nicht wegwischen, sie dürfen ohne Dienst nicht stehen bleiben.
        val remaining = LiveFollowRegistry.all()
        LiveFollowRegistry.clear()
        remaining.forEach { LiveFollowNotifications.cancel(this, LiveFollowNotifications.ongoingId(it.meetingId)) }

        super.onDestroy()
    }

    override fun getTaskConfig(intent: Intent?): HeadlessJsTaskConfig? {
        if (intent?.action != ACTION_START) return null

        // Kein Zeitlimit, der Task läuft, bis keine Begegnung mehr verfolgt wird. Auch erlaubt, wenn die App offen ist.
        return HeadlessJsTaskConfig(TASK_KEY, Arguments.createMap(), 0, true)
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_START -> handleStart(intent, flags, startId)
            ACTION_STOP -> {
                intent.getStringExtra(EXTRA_ID)?.let { LiveFollowController.stop(this, it, notifyJs = true) }

                // Wurde der Dienst nur für diese Aktion neu angelegt, hat er nichts zu tun.
                if (foregroundId == null && LiveFollowRegistry.first() == null) stopSelf()
            }
            else -> stopSelf()
        }

        // Nach einem Absturz des Prozesses startet nichts von selbst neu, die App nimmt das Verfolgen beim Öffnen wieder auf.
        return START_NOT_STICKY
    }

    private fun handleStart(intent: Intent, flags: Int, startId: Int) {
        val data = intent.getStringExtra(EXTRA_ID)?.let { LiveFollowRegistry.get(it) }

        if (data == null) {
            // Beendet, bevor der Dienst losging. Wer startForegroundService ruft, muss trotzdem startForeground rufen.
            startForegroundCompat(0x7fff0001, LiveFollowNotifications.buildPlaceholder(this))
            stopForeground(STOP_FOREGROUND_REMOVE)
            stopSelf()

            return
        }

        val notification = LiveFollowNotifications.buildOngoing(this, data)
        val id = LiveFollowNotifications.ongoingId(data.meetingId)

        synchronized(this) {
            if (foregroundId == null) {
                startForegroundCompat(id, notification)
                foregroundId = data.meetingId
            } else {
                LiveFollowNotifications.post(this, id, notification)
            }
        }

        // Der Task startet einmal, weitere Begegnungen laufen in derselben Schleife (sonst gäbe es zwei).
        if (!taskStarted) {
            taskStarted = true
            super.onStartCommand(intent, flags, startId)
        }
    }

    /** Plant den nächsten JS-Schleifen-Wake-up unabhängig von React-Native-Timern. */
    @Synchronized
    fun scheduleJsWake(delayMs: Long) {
        scheduledWake?.let(wakeHandler::removeCallbacks)

        val runnable = Runnable {
            synchronized(this) { scheduledWake = null }
            Log.d(TAG, "Dispatch scheduled Headless-JS wake")
            LiveFollowModule.emitScheduledWake()
        }

        scheduledWake = runnable
        Log.d(TAG, "Schedule Headless-JS wake in ${delayMs.coerceAtLeast(0L)}ms")
        wakeHandler.postDelayed(runnable, delayMs.coerceAtLeast(0L))
    }

    @Synchronized
    fun cancelScheduledJsWake() {
        scheduledWake?.let(wakeHandler::removeCallbacks)
        scheduledWake = null
    }

    private fun startForegroundCompat(id: Int, notification: Notification) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startForeground(id, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
        } else {
            startForeground(id, notification)
        }
    }

    /**
     * Prüft, ob die Begegnung der Dienst Benachrichtigung noch verfolgt wird. Wenn nicht, wechselt der Dienst auf
     * eine andere oder endet. Aufrufen, bevor die Benachrichtigung der entfernten Begegnung gelöscht wird:
     * eine Dienst Benachrichtigung lässt sich erst löschen, wenn der Dienst auf eine andere gewechselt ist.
     */
    @Synchronized
    fun refreshForeground() {
        val current = foregroundId

        if (current != null && LiveFollowRegistry.contains(current)) return

        val next = LiveFollowRegistry.first()

        if (next == null) {
            if (current != null) stopForeground(STOP_FOREGROUND_REMOVE)

            foregroundId = null
            stopSelf()

            return
        }

        startForegroundCompat(LiveFollowNotifications.ongoingId(next.meetingId), LiveFollowNotifications.buildOngoing(this, next))
        foregroundId = next.meetingId
    }
}
