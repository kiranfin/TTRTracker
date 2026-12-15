import { getMeetingTiming } from './timing';
import type { MeetingDetails } from './types';

function meeting(overrides: Partial<MeetingDetails>): MeetingDetails {
  return overrides as MeetingDetails;
}

describe('getMeetingTiming', () => {
  it('has no start and has not started without a meeting', () => {
    const timing = getMeetingTiming(null);

    expect(timing.startMs).toBeNull();
    expect(timing.hasStarted).toBe(false);
    expect(timing.isCompleted).toBe(false);
  });

  it('reads the UTC start and prefers start_date over scheduled', () => {
    const timing = getMeetingTiming(
      meeting({ start_date: '2026-12-15T18:30:00Z', scheduled: '2026-12-16T18:30:00Z' }),
    );

    expect(timing.startMs).toBe(Date.parse('2026-12-15T18:30:00Z'));
  });

  it('treats a 0:0 meeting as not started and a scored one as started', () => {
    expect(getMeetingTiming(meeting({ matches_home: 0, matches_guest: 0 })).hasStarted).toBe(false);
    expect(getMeetingTiming(meeting({ matches_home: 2, matches_guest: 1 })).hasStarted).toBe(true);
    expect(getMeetingTiming(meeting({ live: true })).hasStarted).toBe(true);
  });

  it('marks finished reports as completed', () => {
    expect(getMeetingTiming(meeting({ is_meeting_complete: true })).isCompleted).toBe(true);
  });
});
