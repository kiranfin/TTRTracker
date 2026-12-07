package expo.modules.livefollow

import org.json.JSONArray
import org.json.JSONObject

/**
 * Was eine Benachrichtigung zeigt. Alle Texte kommen fertig übersetzt aus JS, Kotlin kennt keine Sprache.
 * Als JSON in Intents, damit der Dienst nach einem Neustart des Prozesses dieselbe Benachrichtigung bauen kann.
 */
data class FollowData(
    val meetingId: String,
    val title: String,
    val scoreText: String,
    // Kurzer Text für den Chip in der Statusleiste, z. B. "5:3"
    val shortText: String,
    val subText: String,
    // Längerer Text für Geräte ohne Fortschrittsstil (unter Android 16)
    val detailText: String,
    // "won", "lost" oder "open", ein Eintrag pro Spiel des Mannschaftskampfs
    val segments: List<String>,
    val played: Int,
    val total: Int,
    val deepLink: String,
    // Akzentfarbe der App als "#rrggbb"
    val accentColor: String,
    val openLabel: String,
    val stopLabel: String,
    val channelName: String,
    val finishedChannelName: String,
) {
    fun toJson(): String {
        val json = JSONObject()
        json.put("meetingId", meetingId)
        json.put("title", title)
        json.put("scoreText", scoreText)
        json.put("shortText", shortText)
        json.put("subText", subText)
        json.put("detailText", detailText)
        json.put("segments", JSONArray(segments))
        json.put("played", played)
        json.put("total", total)
        json.put("deepLink", deepLink)
        json.put("accentColor", accentColor)
        json.put("openLabel", openLabel)
        json.put("stopLabel", stopLabel)
        json.put("channelName", channelName)
        json.put("finishedChannelName", finishedChannelName)
        return json.toString()
    }

    companion object {
        fun fromJson(text: String): FollowData? {
            return try {
                val json = JSONObject(text)
                val segmentsJson = json.optJSONArray("segments") ?: JSONArray()

                FollowData(
                    meetingId = json.getString("meetingId"),
                    title = json.optString("title"),
                    scoreText = json.optString("scoreText"),
                    shortText = json.optString("shortText"),
                    subText = json.optString("subText"),
                    detailText = json.optString("detailText"),
                    segments = List(segmentsJson.length()) { segmentsJson.optString(it) },
                    played = json.optInt("played"),
                    total = json.optInt("total"),
                    deepLink = json.optString("deepLink"),
                    accentColor = json.optString("accentColor"),
                    openLabel = json.optString("openLabel"),
                    stopLabel = json.optString("stopLabel"),
                    channelName = json.optString("channelName"),
                    finishedChannelName = json.optString("finishedChannelName"),
                )
            } catch (error: Exception) {
                null
            }
        }
    }
}
