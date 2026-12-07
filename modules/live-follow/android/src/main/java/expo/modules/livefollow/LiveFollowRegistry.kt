package expo.modules.livefollow

/**
 * Welche Begegnungen gerade verfolgt werden, mit dem zuletzt gezeigten Stand. Nur im Arbeitsspeicher des Prozesses:
 * Modul, Dienst und Benachrichtigungsaktionen laufen im selben Prozess. Die Quelle für "was soll verfolgt werden"
 * ist der Speicher der App (JS), hier steht nur, was gerade eine Benachrichtigung hat.
 */
object LiveFollowRegistry {
    private val active = LinkedHashMap<String, FollowData>()

    @Synchronized
    fun put(data: FollowData) {
        active[data.meetingId] = data
    }

    @Synchronized
    fun get(meetingId: String): FollowData? = active[meetingId]

    @Synchronized
    fun contains(meetingId: String) = active.containsKey(meetingId)

    @Synchronized
    fun remove(meetingId: String): FollowData? = active.remove(meetingId)

    @Synchronized
    fun ids(): List<String> = active.keys.toList()

    @Synchronized
    fun first(): FollowData? = active.values.firstOrNull()

    @Synchronized
    fun all(): List<FollowData> = active.values.toList()

    @Synchronized
    fun clear() = active.clear()
}
