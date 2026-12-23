import { ApiError, apiGet } from '../client';
import { fetchMeetingLiveFromDevice } from '../myttLive';
import type { MeetingScoreResponse } from '../../types/tttracker';
import { liveToScore } from '../../utils/liveMeetings';
import { segment } from './shared';

// The backend does not know /score yet (old version, 404 without an error code): until the restart use /live
// instead.
let scoreEndpointMissing = false;

function isMissingRoute(error: unknown) {
  // Only the unknown route of the backend, not an error of the match report (which has a code).
  return error instanceof ApiError && error.status === 404 && !error.code;
}

export const meetingApi = {
  // maxAgeMs: maximum age of the state. When running matches are reloaded regularly this is shorter than the
  // freshness in the cache.
  getMeetingLive(meetingId: string, options?: { maxAgeMs?: number }) {
    return apiGet<unknown>(`/api/meetings/${segment(meetingId)}/live`, undefined, options);
  },
  // A running meeting fresh from myTischtennis, fetched by the device itself (see myttLive). Same shape as
  // /live.
  getMeetingLiveFromDevice(meetingId: string, options?: { signal?: AbortSignal }) {
    return fetchMeetingLiveFromDevice(meetingId, options);
  },
  // Slim score for lists and notifications. If the backend does not know the endpoint yet, the full match
  // report is fetched and brought into the same shape.
  async getMeetingScore(meetingId: string, options?: { maxAgeMs?: number }): Promise<MeetingScoreResponse> {
    if (!scoreEndpointMissing) {
      try {
        return await apiGet<MeetingScoreResponse>(`/api/meetings/${segment(meetingId)}/score`, undefined, options);
      } catch (error) {
        if (!isMissingRoute(error)) throw error;

        scoreEndpointMissing = true;
      }
    }

    return liveToScore(await meetingApi.getMeetingLive(meetingId, options));
  },
  /** Like getMeetingLiveFromDevice, but as a slim score (notification, Now Bar, widget). */
  async getMeetingScoreFromDevice(
    meetingId: string,
    options?: { signal?: AbortSignal },
  ): Promise<MeetingScoreResponse & { quotaRemaining: number | null }> {
    const response = await fetchMeetingLiveFromDevice(meetingId, options);

    return { ...liveToScore(response), quotaRemaining: response.quotaRemaining };
  },
};
