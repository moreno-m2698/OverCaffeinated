// React Native Testing Library reads native host components, so this test runs only in
// jest-expo's iOS and Android projects (the `.test.native.tsx` name). It uses fake timers and a
// fake clock, so a minute can pass without waiting (feature 005 behavior 5).
import { act, renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import { useNow } from '@/components/useNow';

const START = new Date(2026, 10, 28, 12, 0, 0).getTime();

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(START);
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('useNow (feature 005 behavior 5)', () => {
  it('starts with the current time', async () => {
    const { result } = await renderHook(() => useNow());

    expect(result.current).toBe(START);
  });

  it('updates every 60 seconds', async () => {
    const { result } = await renderHook(() => useNow());

    await act(async () => {
      jest.advanceTimersByTime(59_000);
    });
    expect(result.current).toBe(START);

    await act(async () => {
      jest.advanceTimersByTime(1_000);
    });
    expect(result.current).toBe(START + 60_000);
  });

  it('updates when the app becomes active, without waiting for the timer', async () => {
    let onChange: ((state: AppStateStatus) => void) | undefined;
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
      onChange = handler;
      return { remove: jest.fn() };
    });

    const { result } = await renderHook(() => useNow());

    await act(async () => {
      jest.setSystemTime(START + 5 * 60_000);
      onChange?.('active');
    });

    expect(result.current).toBe(START + 5 * 60_000);
  });

  it('ignores app state changes other than active', async () => {
    let onChange: ((state: AppStateStatus) => void) | undefined;
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
      onChange = handler;
      return { remove: jest.fn() };
    });

    const { result } = await renderHook(() => useNow());

    await act(async () => {
      jest.setSystemTime(START + 5 * 60_000);
      onChange?.('background');
    });

    expect(result.current).toBe(START);
  });

  it('stops its timer and removes its app state listener when unmounted', async () => {
    const remove = jest.fn();
    jest.spyOn(AppState, 'addEventListener').mockImplementation(() => ({ remove }));

    const clearInterval = jest.spyOn(global, 'clearInterval');
    const { unmount } = await renderHook(() => useNow());
    expect(clearInterval).not.toHaveBeenCalled();

    await unmount();

    expect(clearInterval).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledTimes(1);
  });
});
