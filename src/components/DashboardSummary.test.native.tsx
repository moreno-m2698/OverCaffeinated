// React Native Testing Library reads native host components, so this test runs only in
// jest-expo's iOS and Android projects (the `.test.native.tsx` name). The summaries are built by
// hand, with exact amounts, so each wording and rounding case is set directly (feature 005 C5).
import { fireEvent, render, screen, type RenderResult } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { DashboardSummary } from '@/components/DashboardSummary';
import { zoneFor } from '@/domain/caffeine/thresholds';
import { describeForScreenReader } from '@/domain/dashboard';
import type { DashboardSummary as Summary } from '@/domain/dashboard.types';
import { formatClockTime, formatMoment } from '@/domain/time/clock';
import type { ClockTime, Settings } from '@/domain/types';
import { darkColors, lightColors } from '@/theme/tokens';

const mockRouter = {
  push: jest.fn(),
  back: jest.fn(),
  replace: jest.fn(),
  canGoBack: jest.fn(() => true),
};

jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => ({}),
  Link: () => null,
}));

const BEDTIME: ClockTime = { hour: 23, minute: 0 };
const BEDTIME_TEXT = formatClockTime(BEDTIME);
const WAKE = new Date(2026, 10, 29, 7, 0).getTime();
const WAKE_TEXT = formatMoment(WAKE);
const BEDTIME_MOMENT = new Date(2026, 10, 28, 23, 0).getTime();
const BEDTIME_MOMENT_TEXT = formatMoment(BEDTIME_MOMENT);
/** The text of the sleep window before the wake time (behavior 8). */
const WINDOW_TEXT = `${BEDTIME_MOMENT_TEXT}–${WAKE_TEXT}`;
const NOW = new Date(2026, 10, 28, 12, 0).getTime();
const DAY_START = new Date(2026, 10, 28).getTime();

const SETTINGS: Settings = {
  bedtime: BEDTIME,
  sleepMinutes: 480,
  sleepThresholdMg: 30,
  dailyLimitMg: 400,
  volumeUnit: null,
  profile: 'average',
};

/** A summary with an exact "now" amount and the given sleep and total values. */
function summaryWith(options: {
  nowMg?: number;
  sleep?: { mg: number; inWindow?: boolean; thresholdMg?: number; emptyWindow?: boolean } | null;
  totalMg?: number;
  limitMg?: number;
}): Summary {
  const nowMg = options.nowMg ?? 120;
  const thresholdMg = options.sleep?.thresholdMg ?? 30;
  const sleepMg = options.sleep?.mg ?? 0;
  const inWindow = options.sleep?.inWindow ?? false;
  // A 0-minute sleep has an empty window at bedtime (002 Z1).
  const sleepEnd = options.sleep?.emptyWindow === true ? BEDTIME_MOMENT : WAKE;
  const totalMg = options.totalMg ?? 205;
  const limitMg = options.limitMg ?? 400;
  return {
    now: { at: NOW, mg: nowMg, zone: zoneFor(nowMg) },
    sleep:
      options.sleep === null || options.sleep === undefined
        ? null
        : {
            window: { start: BEDTIME_MOMENT, end: sleepEnd },
            inWindow,
            mg: sleepMg,
            at: inWindow ? sleepEnd : BEDTIME_MOMENT,
            thresholdMg,
            above: sleepMg > thresholdMg,
          },
    today: { totalMg, limitMg, above: totalMg > limitMg },
    chart: {
      range: { start: DAY_START, end: WAKE },
      points: [
        { at: DAY_START, mg: 0 },
        { at: NOW, mg: nowMg },
        { at: WAKE, mg: sleepMg },
      ],
      yMaxMg: 100,
      drinkTimes: [],
    },
  };
}

let lastView: RenderResult | undefined;

async function renderSummary(summary: Summary, settings: Settings = SETTINGS) {
  lastView = await render(<DashboardSummary summary={summary} settings={settings} now={NOW} />);
}

/**
 * The warning icons on screen. WarningIcon draws a 24-by-24 SVG, and the chart's SVG is wider, so the
 * icon is found by its host SVG node.
 */
function warningIcons() {
  return (
    lastView?.root?.queryAll(
      (node) => typeof node.type === 'string' && node.type.startsWith('RNSVGSvg') && node.props.vbWidth === 24,
    ) ?? []
  );
}

/** The color a text node is drawn in, from its style. */
function colorOf(text: string): unknown {
  return StyleSheet.flatten(screen.getByText(text).props.style).color;
}

describe('DashboardSummary', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('now (behavior 1)', () => {
    it('shows the whole mg in the body and the effect zone label underneath', async () => {
      await renderSummary(summaryWith({ nowMg: 120.4, sleep: null }));

      expect(screen.getByText('About 120 mg in your system')).toBeTruthy();
      expect(screen.getByText('Typical alertness range')).toBeTruthy();
    });

    it('uses the thousands separator the total uses', async () => {
      await renderSummary(summaryWith({ nowMg: 1205, sleep: null }));

      expect(screen.getByText(`About ${new Intl.NumberFormat().format(1205)} mg in your system`)).toBeTruthy();
    });

    it('says less than 1 mg below 1 mg', async () => {
      await renderSummary(summaryWith({ nowMg: 0.4, sleep: null }));

      expect(screen.getByText('Less than 1 mg in your system')).toBeTruthy();
    });
  });

  describe('bedtime (behavior 2, revised by 006 behavior 8)', () => {
    it('says the peak while you sleep, and that it is below the threshold, before the window', async () => {
      await renderSummary(summaryWith({ sleep: { mg: 25 } }));

      expect(
        screen.getByText(`While you sleep (${WINDOW_TEXT}): up to 25 mg, below your 30 mg sleep threshold.`),
      ).toBeTruthy();
      expect(warningIcons()).toHaveLength(0);
    });

    it('uses the warning color and the icon, not color alone, above the threshold', async () => {
      await renderSummary(summaryWith({ sleep: { mg: 31 } }));

      const text = `While you sleep (${WINDOW_TEXT}): up to 31 mg, above your 30 mg sleep threshold.`;
      expect(screen.getByText(text)).toBeTruthy();
      expect([lightColors.warning, darkColors.warning]).toContain(colorOf(text));
      expect(warningIcons()).toHaveLength(1);
    });

    it('says less than 1 mg before the window below 1 mg', async () => {
      await renderSummary(summaryWith({ sleep: { mg: 0.2 } }));

      expect(
        screen.getByText(`While you sleep (${WINDOW_TEXT}): less than 1 mg, below your 30 mg sleep threshold.`),
      ).toBeTruthy();
    });

    it('uses the threshold from settings in the wording', async () => {
      await renderSummary(summaryWith({ sleep: { mg: 25, thresholdMg: 20 } }), {
        ...SETTINGS,
        sleepThresholdMg: 20,
      });

      expect(
        screen.getByText(`While you sleep (${WINDOW_TEXT}): up to 25 mg, above your 20 mg sleep threshold.`),
      ).toBeTruthy();
    });

    it('says the amount at bedtime, with the old wording, when the sleep is 0 minutes (empty window)', async () => {
      await renderSummary(summaryWith({ sleep: { mg: 25, emptyWindow: true } }));

      expect(
        screen.getByText(`At bedtime (${BEDTIME_TEXT}): about 25 mg, below your 30 mg sleep threshold.`),
      ).toBeTruthy();
      expect(screen.queryByText(/While you sleep/)).toBeNull();
      expect(warningIcons()).toHaveLength(0);
    });

    it('says the amount at bedtime above the threshold with the icon when the sleep is 0 minutes', async () => {
      await renderSummary(summaryWith({ sleep: { mg: 31, emptyWindow: true } }));

      const text = `At bedtime (${BEDTIME_TEXT}): about 31 mg, above your 30 mg sleep threshold.`;
      expect(screen.getByText(text)).toBeTruthy();
      expect(warningIcons()).toHaveLength(1);
    });

    describe('rounding (C5): the comparison uses the unrounded amount', () => {
      it.each([
        [30.2, 'up to 30 mg, just above', true],
        [29.96, 'up to 30 mg, just below', false],
        [31, 'up to 31 mg, above', true],
        [25, 'up to 25 mg, below', false],
      ])('%p mg reads "%s"', async (mg, phrase, warning) => {
        await renderSummary(summaryWith({ sleep: { mg } }));

        const text = `While you sleep (${WINDOW_TEXT}): ${phrase} your 30 mg sleep threshold.`;
        expect(screen.getByText(text)).toBeTruthy();
        expect(warningIcons()).toHaveLength(warning ? 1 : 0);
      });
    });

    it('says until you wake, with the peak up to the wake time, inside the sleep window', async () => {
      await renderSummary(summaryWith({ sleep: { mg: 45, inWindow: true } }));

      const text = `Until you wake (${WAKE_TEXT}): up to 45 mg, above your 30 mg sleep threshold.`;
      expect(screen.getByText(text)).toBeTruthy();
      expect([lightColors.warning, darkColors.warning]).toContain(colorOf(text));
      expect(warningIcons()).toHaveLength(1);
    });

    it('says the in-window peak below the threshold without the icon', async () => {
      await renderSummary(summaryWith({ sleep: { mg: 25, inWindow: true } }));

      expect(
        screen.getByText(`Until you wake (${WAKE_TEXT}): up to 25 mg, below your 30 mg sleep threshold.`),
      ).toBeTruthy();
      expect(warningIcons()).toHaveLength(0);
    });
  });

  describe('today (behavior 3)', () => {
    it('shows the total of the day against the guideline', async () => {
      await renderSummary(summaryWith({ sleep: null, totalMg: 205, limitMg: 400 }));

      expect(screen.getByText('Today: 205 of 400 mg daily guideline.')).toBeTruthy();
      expect(warningIcons()).toHaveLength(0);
    });

    it('goes past the guideline without capping, with the warning color and the icon', async () => {
      await renderSummary(summaryWith({ sleep: null, totalMg: 450, limitMg: 400 }));

      const text = 'Today: 450 of 400 mg daily guideline.';
      expect(screen.getByText(text)).toBeTruthy();
      expect([lightColors.warning, darkColors.warning]).toContain(colorOf(text));
      expect(warningIcons()).toHaveLength(1);
    });

    it('warns with the color and icon when the rounded total equals the guideline but is over it', async () => {
      await renderSummary(summaryWith({ sleep: null, totalMg: 400.3, limitMg: 400 }));

      expect(screen.getByText('Today: 400 of 400 mg daily guideline.')).toBeTruthy();
      expect(warningIcons()).toHaveLength(1);
    });
  });

  describe('no bedtime (behavior 7)', () => {
    it('shows the "Set your bedtime" card in place of the bedtime line', async () => {
      await renderSummary(summaryWith({ sleep: null }), { ...SETTINGS, bedtime: null });

      expect(
        screen.getByText('Set your bedtime to see how much caffeine will be left when you go to sleep.'),
      ).toBeTruthy();
      expect(screen.queryByText(/At bedtime/)).toBeNull();
      expect(screen.queryByText(/Until you wake/)).toBeNull();
    });

    it('links the card to Settings', async () => {
      await renderSummary(summaryWith({ sleep: null }), { ...SETTINGS, bedtime: null });

      await fireEvent.press(screen.getByRole('link', { name: 'Set your bedtime' }));

      expect(mockRouter.push).toHaveBeenLastCalledWith('/settings');
    });
  });

  describe('chart and text alternative (behaviors 4 and 6)', () => {
    it('gives the chart the screen-reader text from describeForScreenReader', async () => {
      const summary = summaryWith({ nowMg: 120, sleep: { mg: 25 }, totalMg: 205 });
      await renderSummary(summary);

      expect(screen.getByLabelText(describeForScreenReader(summary, formatMoment))).toBeTruthy();
    });

    it('links to the About page from a note beside the chart', async () => {
      await renderSummary(summaryWith({ sleep: { mg: 25 } }));

      await fireEvent.press(
        screen.getByRole('link', { name: 'Zones are approximate. About the estimates' }),
      );

      expect(mockRouter.push).toHaveBeenLastCalledWith('/about');
    });
  });
});
