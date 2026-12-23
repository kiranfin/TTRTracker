export { FETCH_TIMEOUT_MS, MAX_PAUSE_WAIT_MS, NEW_FOLLOW_GRACE_MS, shouldGiveUp, nextFollowDelay, errorBackoffDelay } from './pace';
export type { FollowPace } from './pace';
export { formatClock, hasScoreStarted, getScorePair, isFollowFinished, shortTeamName, getFollowGameInfo, buildFollowState } from './score';
export type { FollowMode, FollowStateContext } from './score';
