import { getTtrGoalProgress } from './ttrGoal';

describe('getTtrGoalProgress', () => {
  it('measures the way from the season start to the goal', () => {
    expect(getTtrGoalProgress(1575, 1550, 1650)).toEqual({ reached: false, remaining: 75, fraction: 0.25 });
  });

  it('is full once the goal is reached', () => {
    expect(getTtrGoalProgress(1660, 1550, 1650)).toEqual({ reached: true, remaining: 0, fraction: 1 });
  });

  it('stays at zero when the TTR fell below the start or the start is already above the goal', () => {
    expect(getTtrGoalProgress(1540, 1550, 1650).fraction).toBe(0);
    expect(getTtrGoalProgress(1600, 1700, 1650).fraction).toBe(0);
  });
});
