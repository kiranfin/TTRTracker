package expo.modules.livefollow

import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.os.Build
import android.provider.Settings
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record

class FollowLabelsRecord : Record {
    @Field val open: String = ""
    @Field val stop: String = ""
    @Field val channel: String = ""
    @Field val finishedChannel: String = ""
}

class FollowStateRecord : Record {
    @Field val meetingId: String = ""
    @Field val title: String = ""
    @Field val scoreText: String = ""
    @Field val shortText: String = ""
    @Field val subText: String = ""
    @Field val detailText: String = ""
    @Field val segments: List<String> = emptyList()
    @Field val played: Int = 0
    @Field val total: Int = 0
    @Field val deepLink: String = ""
    @Field val accentColor: String = ""
    @Field val labels: FollowLabelsRecord = FollowLabelsRecord()

    fun toData() = FollowData(
        meetingId = meetingId,
        title = title,
        scoreText = scoreText,
        shortText = shortText,
        subText = subText,
        detailText = detailText,
        segments = segments,
        played = played,
        total = total,
        deepLink = deepLink,
        accentColor = accentColor,
        openLabel = labels.open,
        stopLabel = labels.stop,
        channelName = labels.channel,
        finishedChannelName = labels.finishedChannel,
    )
}

class LiveFollowModule : Module() {
    companion object {
        @Volatile
        private var current: LiveFollowModule? = null

        /** Meldet JS, dass in der Benachrichtigung auf Beenden getippt oder sie weggewischt wurde. */
        fun emitStopRequested(meetingId: String) {
            current?.sendEvent("onStopRequested", mapOf("meetingId" to meetingId))
        }

        /** Weckt den Headless Task, wenn der native Handler seine Wartezeit erreicht hat. */
        fun emitScheduledWake() {
            current?.sendEvent("onScheduledWake", emptyMap<String, Any>())
        }

        // Ziel eines Tipps auf die Benachrichtigung, bis JS es mit consumeOpenRequest abholt.
        @Volatile
        private var pendingOpenLink: String? = null

        /** Link der Spielseite aus dem Intent des Tipps (siehe LiveFollowNotifications.openIntent), nur einmal lesbar. */
        private fun takeOpenLink(intent: Intent): String? {
            if (intent.action != LiveFollowNotifications.ACTION_OPEN) return null

            val link = intent.getStringExtra(LiveFollowNotifications.EXTRA_OPEN_LINK)?.takeIf { it.isNotBlank() }
            intent.removeExtra(LiveFollowNotifications.EXTRA_OPEN_LINK)

            return link
        }
    }

    private val context: Context
        get() = appContext.reactContext?.applicationContext ?: throw Exceptions.ReactContextLost()

    override fun definition() = ModuleDefinition {
        Name("LiveFollow")

        Events("onStopRequested", "onScheduledWake", "onOpenRequested")

        OnCreate {
            current = this@LiveFollowModule
        }

        OnDestroy {
            if (current === this@LiveFollowModule) current = null
        }

        // Tipp auf die Benachrichtigung bei laufender App: JS holt das Ziel mit consumeOpenRequest ab.
        OnNewIntent { intent ->
            val link = takeOpenLink(intent) ?: return@OnNewIntent

            pendingOpenLink = link
            sendEvent("onOpenRequested", mapOf("link" to link))
        }

        // Ziel des letzten Tipps, null ohne. Beim kalten Start steht es im Intent, mit dem die App gestartet wurde.
        Function("consumeOpenRequest") {
            val link = pendingOpenLink ?: appContext.currentActivity?.intent?.let { takeOpenLink(it) }

            pendingOpenLink = null
            link
        }

        // Startet den Dienst für eine Begegnung. false, wenn das System den Start verweigert.
        Function("start") { state: FollowStateRecord ->
            LiveFollowController.start(context, state.toData())
        }

        Function("update") { state: FollowStateRecord ->
            LiveFollowController.update(context, state.toData())
        }

        Function("finish") { state: FollowStateRecord ->
            LiveFollowController.finish(context, state.toData())
        }

        Function("stop") { meetingId: String ->
            LiveFollowController.stop(context, meetingId, notifyJs = false)
        }

        Function("stopAll") {
            LiveFollowController.stopAll(context)
        }

        Function("getActive") {
            LiveFollowRegistry.ids()
        }

        // Native Handler statt setTimeout: One UI kann React-Native-Timer im Hintergrund pausieren.
        Function("scheduleWake") { delayMs: Double ->
            LiveFollowService.instance?.scheduleJsWake(delayMs.toLong().coerceAtLeast(0L))
        }

        Function("cancelScheduledWake") {
            LiveFollowService.instance?.cancelScheduledJsWake()
        }

        // Ab Android 16 darf der Nutzer Live Updates pro App abschalten.
        Function("canPostPromoted") {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.BAKLAVA) {
                context.getSystemService(NotificationManager::class.java)?.canPostPromotedNotifications() ?: false
            } else {
                false
            }
        }

        Function("openPromotionSettings") {
            val appSettings = Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                .putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.BAKLAVA) {
                // Samsung kennt die Live Update Seite nicht immer, dann die Benachrichtigungseinstellungen der App.
                val promotion = Intent(Settings.ACTION_APP_NOTIFICATION_PROMOTION_SETTINGS)
                    .putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)

                SamsungNowBar.startSettings(context, promotion, appSettings)
            } else {
                SamsungNowBar.startSettings(context, appSettings)
            }
        }

        // Wie die Now Bar auf Samsung gerade zustande kommt: "none", "allApps", "needsSetting" oder "automation".
        Function("getSamsungNowBarMode") {
            SamsungNowBar.mode(context).js
        }

        Function("openDeveloperOptions") {
            SamsungNowBar.openDeveloperOptions(context)
        }

        // Nach "Live verfolgen" aus Erinnerung oder Widget: zurück dorthin, wo der Nutzer war. Die Now Bar und der Chip
        // erscheinen erst, wenn die App nicht mehr im Vordergrund ist. Die Spielseite bleibt im Verlauf.
        Function("moveToBackground") {
            val activity = appContext.currentActivity ?: return@Function false

            activity.runOnUiThread { activity.moveTaskToBack(true) }
            true
        }
    }
}
