// Native tests for the intake warnings component (feature 006 behaviors 2, 3, 9, and 10). The router
// and the announce module are fakes, and the debounce uses fake timers (acceptance criterion 10).
import { act, fireEvent, render, screen, within, type RenderResult } from '@testing-library/react-native';

import { ANNOUNCE_DELAY_MS, IntakeWarnings } from '@/components/IntakeWarnings';
import { formatMoment } from '@/domain/time/clock';
import type { IntakeWarning } from '@/domain/warnings.types';
import { warningText } from '@/domain/warnings';
import { announce } from '@/platform/announce';

const mockRouter = {
  push: jest.fn(),
  back: jest.fn(),
  replace: jest.fn(),
  canGoBack: jest.fn(() => true),
};

jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
}));

jest.mock('@/platform/announce', () => ({
  announce: jest.fn(),
}));

const sleepWarning: IntakeWarning = {
  kind: 'sleep',
  mg: 48,
  thresholdMg: 30,
  window: {
    start: new Date(2026, 10, 28, 23, 0).getTime(),
    end: new Date(2026, 10, 29, 7, 0).getTime(),
  },
  inWindow: false,
};

const dailyWarning: IntakeWarning = {
  kind: 'daily',
  totalMg: 455,
  limitMg: 400,
  day: 'today',
};

const otherDailyWarning: IntakeWarning = {
  kind: 'daily',
  totalMg: 420,
  limitMg: 400,
  day: 'yesterday',
};

/** The heading and body of a warning, as the screen shows them. */
function wordsOf(warning: IntakeWarning) {
  return warningText(warning, formatMoment);
}

/** The warning icons drawn in the view: one SVG path each (see WarningIcon). */
function iconsIn(view: RenderResult): unknown[] {
  return collectNodes(view.toJSON(), (node) => node.type === 'RNSVGPath');
}

/** The polite live region, found by its test ID. */
function liveRegion() {
  return screen.getByTestId('intake-warnings-live-region');
}

interface HostNode {
  type: string;
  props: Record<string, unknown>;
  children: (HostNode | string)[] | null;
}

/** Every host node in a rendered tree that matches. Renders nothing as an empty list. */
function collectNodes(tree: unknown, matches: (node: HostNode) => boolean): HostNode[] {
  const found: HostNode[] = [];
  const visit = (node: HostNode | string | null | undefined | HostNode[]) => {
    if (node === null || node === undefined || typeof node === 'string') {
      return;
    }
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    if (matches(node)) {
      found.push(node);
    }
    (node.children ?? []).forEach(visit);
  };
  visit(tree as HostNode | HostNode[] | null);
  return found;
}

beforeEach(() => {
  jest.clearAllMocks();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('IntakeWarnings: wording and layout', () => {
  it('shows the sleep wording from warningText, with the icon and the About link', async () => {
    const view = await render(<IntakeWarnings warnings={[sleepWarning]} />);

    const words = wordsOf(sleepWarning);
    expect(screen.getByText(words.heading)).toBeTruthy();
    expect(screen.getByText(words.body)).toBeTruthy();
    expect(screen.getByText(/With this drink, you'd have up to 48 mg/)).toBeTruthy();
    expect(iconsIn(view)).toHaveLength(1);
  });

  it('shows the daily wording from warningText, sleep first when both are given', async () => {
    const view = await render(<IntakeWarnings warnings={[sleepWarning, dailyWarning]} />);

    expect(screen.getByText('May affect your sleep.')).toBeTruthy();
    expect(screen.getByText('Above your daily guideline.')).toBeTruthy();
    expect(screen.getByText(wordsOf(dailyWarning).body)).toBeTruthy();
    expect(iconsIn(view)).toHaveLength(2);

    const headings = screen.getAllByText(/May affect your sleep\.|Above your daily guideline\./);
    expect(headings.map((node) => node.props.children)).toEqual([
      'May affect your sleep.',
      'Above your daily guideline.',
    ]);
  });

  it('uses the yesterday wording for a drink on another day', async () => {
    await render(<IntakeWarnings warnings={[otherDailyWarning]} />);

    expect(screen.getByText(/yesterday's total to 420 mg/)).toBeTruthy();
  });

  it('opens About the estimates from the link', async () => {
    await render(<IntakeWarnings warnings={[dailyWarning]} />);

    await act(async () => {
      fireEvent.press(screen.getByRole('link', { name: 'About the estimates' }));
    });

    expect(mockRouter.push).toHaveBeenCalledWith('/about');
  });

  it('renders no visible warning and no link for an empty list', async () => {
    const view = await render(<IntakeWarnings warnings={[]} />);

    expect(screen.queryByText('May affect your sleep.')).toBeNull();
    expect(screen.queryByText('Above your daily guideline.')).toBeNull();
    expect(screen.queryByRole('link', { name: 'About the estimates' })).toBeNull();
    expect(iconsIn(view)).toHaveLength(0);
  });
});

describe('IntakeWarnings: live region (behavior 9)', () => {
  it('keeps a polite live region mounted, with the props for both platforms', async () => {
    await render(<IntakeWarnings warnings={[]} />);

    expect(liveRegion().props.accessibilityLiveRegion).toBe('polite');
    expect(liveRegion().props['aria-live']).toBe('polite');
  });

  it('keeps the live region mounted, visually hidden but not display none', async () => {
    await render(<IntakeWarnings warnings={[dailyWarning]} />);

    const region = liveRegion();
    expect(region.props.style).toEqual(expect.objectContaining({ position: 'absolute', width: 1, height: 1 }));
    expect(region.props.style.display).toBeUndefined();
    expect(region.props.style.opacity).toBeUndefined();
  });
});

describe('IntakeWarnings: debounced announcement (acceptance criterion 10)', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  it('announces once, with the final text, after typing stops', async () => {
    const first: IntakeWarning = { ...dailyWarning, totalMg: 401 };
    const second: IntakeWarning = { ...dailyWarning, totalMg: 402 };
    const third: IntakeWarning = { ...dailyWarning, totalMg: 403 };
    const view = await render(<IntakeWarnings warnings={[first]} />);

    await act(async () => {
      jest.advanceTimersByTime(300);
    });
    await view.rerender(<IntakeWarnings warnings={[second]} />);
    await act(async () => {
      jest.advanceTimersByTime(300);
    });
    await view.rerender(<IntakeWarnings warnings={[third]} />);

    // Visible text updates at once (behavior 9 is about the announcement, not the screen).
    expect(screen.getByText(wordsOf(third).body)).toBeTruthy();
    expect(announce).not.toHaveBeenCalled();

    await act(async () => {
      jest.advanceTimersByTime(ANNOUNCE_DELAY_MS - 1);
    });
    expect(announce).not.toHaveBeenCalled();

    await act(async () => {
      jest.advanceTimersByTime(1);
    });
    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith(`${wordsOf(third).heading} ${wordsOf(third).body}`);
  });

  it('puts the combined heading and body of all warnings in the live region', async () => {
    const view = await render(<IntakeWarnings warnings={[sleepWarning, dailyWarning]} />);

    await act(async () => {
      jest.advanceTimersByTime(ANNOUNCE_DELAY_MS);
    });
    await view.rerender(<IntakeWarnings warnings={[sleepWarning, dailyWarning]} />);

    const text = within(liveRegion()).getByText(/May affect your sleep\./);
    expect(text.props.children).toBe(
      `${wordsOf(sleepWarning).heading} ${wordsOf(sleepWarning).body} ${wordsOf(dailyWarning).heading} ${wordsOf(dailyWarning).body}`,
    );
    expect(announce).toHaveBeenCalledTimes(1);
  });

  it('does not announce when the warnings clear', async () => {
    const view = await render(<IntakeWarnings warnings={[dailyWarning]} />);
    await act(async () => {
      jest.advanceTimersByTime(ANNOUNCE_DELAY_MS);
    });
    expect(announce).toHaveBeenCalledTimes(1);

    await view.rerender(<IntakeWarnings warnings={[]} />);
    await act(async () => {
      jest.advanceTimersByTime(ANNOUNCE_DELAY_MS);
    });

    expect(announce).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Above your daily guideline.')).toBeNull();
  });
});
