// React Native Testing Library reads native host components, so this test runs only in
// jest-expo's iOS and Android projects (the `.test.native.tsx` name). It uses fake timers and a
// fake clock, so midnight can be crossed without waiting.
import { act, renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import { dayContaining } from '@/domain/time/day';
import { useToday } from '@/components/useToday';

const HOUR_MS = 60 * 60 * 1000;

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date(2026, 5, 15, 23, 0, 0));
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('useToday (feature 003c rule C3)', () => {
  it('starts with today\'s range', async () => {
    const { result } = await renderHook(() => useToday());

    expect(result.current).toEqual(dayContaining(new Date(2026, 5, 15, 23, 0, 0).getTime()));
  });

  it('moves to the next day after midnight, without a reload', async () => {
    const { result } = await renderHook(() => useToday());

    await act(async () => {
      jest.setSystemTime(new Date(2026, 5, 16, 0, 0, 1));
      jest.advanceTimersByTime(2 * HOUR_MS);
    });

    expect(result.current).toEqual({
      start: new Date(2026, 5, 16).getTime(),
      end: new Date(2026, 5, 17).getTime(),
    });
  });

  it('checks again when the app becomes active, after a late timer', async () => {
    let onChange: ((state: AppStateStatus) => void) | undefined;
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
      onChange = handler;
      return { remove: jest.fn() };
    });

    const { result } = await renderHook(() => useToday());

    // The phone slept through midnight, so the timer hasn't run yet.
    await act(async () => {
      jest.setSystemTime(new Date(2026, 5, 16, 9, 0, 0));
    });
    expect(result.current.start).toBe(new Date(2026, 5, 15).getTime());

    await act(async () => {
      onChange?.('active');
    });
    expect(result.current.start).toBe(new Date(2026, 5, 16).getTime());
  });

  it('ignores app state changes other than active', async () => {
    let onChange: ((state: AppStateStatus) => void) | undefined;
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
      onChange = handler;
      return { remove: jest.fn() };
    });

    const { result } = await renderHook(() => useToday());
    const before = result.current;

    await act(async () => {
      jest.setSystemTime(new Date(2026, 5, 16, 9, 0, 0));
      onChange?.('background');
    });

    expect(result.current).toBe(before);
  });

  it('removes its app state listener on unmount', async () => {
    const remove = jest.fn();
    jest.spyOn(AppState, 'addEventListener').mockImplementation(() => ({ remove }));

    const { unmount } = await renderHook(() => useToday());
    await unmount();

    expect(remove).toHaveBeenCalledTimes(1);
  });
});
