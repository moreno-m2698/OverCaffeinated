// React Native Testing Library reads native host components, so this test runs only in
// jest-expo's iOS and Android projects (the `.test.native.tsx` name). Timers are faked, and time
// moves with act and advanceTimersByTime, never waitFor (fake timers don't work with waitFor).
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useEffect } from 'react';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { UNDO_VISIBLE_MS, UNDO_WARNING_VISIBLE_MS, UndoProvider, useUndo } from '@/components/UndoBar';
import { announce } from '@/platform/announce';

jest.mock('@/platform/announce', () => ({
  announce: jest.fn(),
}));

const announceMock = announce as jest.MockedFunction<typeof announce>;

// Fixed safe-area insets, so the bar renders the same on every platform.
const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

type UndoApi = ReturnType<typeof useUndo>;

/** Passes the Undo API from a child to the test, so the test can call show() like a screen would. */
function Harness({ onApi }: { onApi(api: UndoApi): void }) {
  const api = useUndo();
  useEffect(() => {
    onApi(api);
  }, [api, onApi]);
  return <Text>Screen</Text>;
}

async function renderBar() {
  const handle: { api: UndoApi | null } = { api: null };
  await render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <UndoProvider>
        <Harness
          onApi={(api) => {
            handle.api = api;
          }}
        />
      </UndoProvider>
    </SafeAreaProvider>,
  );
  return handle;
}

/** Shows a message through the Undo API, inside act so React applies the update. */
async function show(handle: { api: UndoApi | null }, text: string, onUndo = jest.fn(), detail?: string) {
  await act(async () => {
    handle.api?.show({ text, onUndo, detail });
  });
  return onUndo;
}

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

function undoButton(text: string) {
  return screen.queryByRole('button', { name: `Undo: ${text}` });
}

async function pressUndo(text: string) {
  await act(async () => {
    fireEvent.press(screen.getByRole('button', { name: `Undo: ${text}` }));
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  announceMock.mockClear();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('UndoBar', () => {
  it('shows the message text and an Undo button labeled with it', async () => {
    const bar = await renderBar();

    await show(bar, 'Deleted Morning brew');

    expect(screen.getByText('Deleted Morning brew')).toBeTruthy();
    expect(undoButton('Deleted Morning brew')).toBeTruthy();
  });

  it('announces the message once when it is shown', async () => {
    const bar = await renderBar();

    await show(bar, 'Deleted Morning brew');

    expect(announceMock).toHaveBeenCalledTimes(1);
    expect(announceMock).toHaveBeenCalledWith('Deleted Morning brew');
  });

  it('calls onUndo once and hides the bar when Undo is pressed', async () => {
    const bar = await renderBar();
    const onUndo = await show(bar, 'Deleted Morning brew');

    await pressUndo('Deleted Morning brew');

    expect(onUndo).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Deleted Morning brew')).toBeNull();
    expect(undoButton('Deleted Morning brew')).toBeNull();
  });

  it('stays visible for at least 5 seconds and hides after that', async () => {
    const bar = await renderBar();
    await show(bar, 'Deleted Morning brew');

    await advance(4900);
    expect(screen.getByText('Deleted Morning brew')).toBeTruthy();

    await advance(1200);
    expect(screen.queryByText('Deleted Morning brew')).toBeNull();
  });

  it('replaces the current message with a new one, and only the new one can be undone', async () => {
    const bar = await renderBar();
    const firstUndo = await show(bar, 'Deleted Morning brew');
    const secondUndo = await show(bar, 'Logged again');

    expect(screen.queryByText('Deleted Morning brew')).toBeNull();
    expect(screen.getByText('Logged again')).toBeTruthy();
    expect(undoButton('Deleted Morning brew')).toBeNull();

    await pressUndo('Logged again');

    expect(secondUndo).toHaveBeenCalledTimes(1);
    expect(firstUndo).not.toHaveBeenCalled();
  });

  it('gives a new message its own full time, even when the old timer would have ended first', async () => {
    const bar = await renderBar();
    await show(bar, 'Deleted Morning brew');

    await advance(4000);
    await show(bar, 'Logged again');
    await advance(4000);

    expect(screen.getByText('Logged again')).toBeTruthy();
  });

  describe('detail line (feature 006 PD6)', () => {
    const DETAIL = 'Today\'s total is now 455 mg, above your 400 mg guideline.';

    it('shows the detail as a second line under the text, with the Undo button labeled with the text only', async () => {
      const bar = await renderBar();

      await show(bar, 'Logged Brewed coffee again', jest.fn(), DETAIL);

      expect(screen.getByText('Logged Brewed coffee again')).toBeTruthy();
      expect(screen.getByText(DETAIL)).toBeTruthy();
      expect(undoButton('Logged Brewed coffee again')).toBeTruthy();
      expect(screen.queryByText(`Undo: Logged Brewed coffee again. ${DETAIL}`)).toBeNull();
    });

    it('announces the text and the detail once, as one announcement', async () => {
      const bar = await renderBar();

      await show(bar, 'Logged Brewed coffee again', jest.fn(), DETAIL);

      expect(announceMock).toHaveBeenCalledTimes(1);
      expect(announceMock).toHaveBeenCalledWith(`Logged Brewed coffee again. ${DETAIL}`);
    });

    it('stays visible for 10 seconds, not 6, and hides at 10 seconds', async () => {
      expect(UNDO_WARNING_VISIBLE_MS).toBe(10000);
      const bar = await renderBar();
      await show(bar, 'Logged Brewed coffee again', jest.fn(), DETAIL);

      await advance(UNDO_VISIBLE_MS + 1000);
      expect(screen.getByText(DETAIL)).toBeTruthy();

      await advance(UNDO_WARNING_VISIBLE_MS - UNDO_VISIBLE_MS - 1000 - 100);
      expect(screen.getByText('Logged Brewed coffee again')).toBeTruthy();

      await advance(100);
      expect(screen.queryByText('Logged Brewed coffee again')).toBeNull();
      expect(screen.queryByText(DETAIL)).toBeNull();
    });

    it('still undoes the message, which removes only what the onUndo callback does', async () => {
      const bar = await renderBar();
      const onUndo = await show(bar, 'Logged Brewed coffee again', jest.fn(), DETAIL);

      await pressUndo('Logged Brewed coffee again');

      expect(onUndo).toHaveBeenCalledTimes(1);
      expect(screen.queryByText(DETAIL)).toBeNull();
    });

    it('keeps a message without a detail at 6 seconds, with one announcement of the text only', async () => {
      const bar = await renderBar();
      await show(bar, 'Logged Brewed coffee again');

      expect(announceMock).toHaveBeenCalledWith('Logged Brewed coffee again');
      await advance(UNDO_VISIBLE_MS - 100);
      expect(screen.getByText('Logged Brewed coffee again')).toBeTruthy();

      await advance(200);
      expect(screen.queryByText('Logged Brewed coffee again')).toBeNull();
    });
  });
});
