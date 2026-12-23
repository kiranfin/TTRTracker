import { act, renderHook } from '@testing-library/react-native';

import { useLoaderSettlers } from './useLoaderSettlers';

describe('useLoaderSettlers', () => {
  afterEach(() => jest.useRealTimers());

  it('resolves waitFor once the loader settles', async () => {
    const { result } = await renderHook(() => useLoaderSettlers());
    let done = false;
    let promise: Promise<void> = Promise.resolve();

    await act(async () => {
      promise = result.current.waitFor('me', () => undefined).then(() => {
        done = true;
      });
    });
    expect(done).toBe(false);

    await act(async () => result.current.settle('me'));
    await promise;

    expect(done).toBe(true);
  });

  it('gives up after the timeout when the loader never settles', async () => {
    jest.useFakeTimers();
    const { result } = await renderHook(() => useLoaderSettlers());
    const trigger = jest.fn();
    let done = false;

    await act(async () => {
      result.current.waitFor('club', trigger).then(() => {
        done = true;
      });
    });
    expect(trigger).toHaveBeenCalledTimes(1);

    await act(async () => {
      jest.advanceTimersByTime(20000);
    });

    expect(done).toBe(true);
  });
});
