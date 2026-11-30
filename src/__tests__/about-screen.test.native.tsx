// Acceptance criterion 11 (feature 004): every number on /about matches the 002 constants and the
// time to peak worked out from them. The page has no router or storage, so it renders on its own.
// React Native Testing Library reads native host components, so this runs only in jest-expo's
// iOS and Android projects (the `.test.native.tsx` name).
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';

import About from '@/app/about';
import { amountAt, timeToPeakHours } from '@/domain/caffeine/model';
import { DEFAULT_PROFILE, paramsFor, PROFILES } from '@/domain/caffeine/profiles';
import {
  DEFAULT_DAILY_LIMIT_MG,
  DEFAULT_SLEEP_THRESHOLD_MG,
  EFFECT_ZONES,
} from '@/domain/caffeine/thresholds';
import { SETTING_LIMITS } from '@/domain/settings';
import { ABOUT_SOURCES, SOURCES } from '@/domain/sources';

// Computed the same way the page computes them, but independently, so the test checks the page
// against the model rather than against itself.
const expectedPeakMinutes = Math.round((timeToPeakHours(paramsFor(DEFAULT_PROFILE)) * 60) / 5) * 5;
const expectedBedtimeMg = Math.round(
  amountAt([{ mg: 107, takenAt: 0 }], 8.8 * 60 * 60 * 1000, paramsFor(DEFAULT_PROFILE)),
);

// The rendered node type RNTL returns, without importing react-test-renderer directly.
type RenderedNode = ReturnType<typeof screen.getAllByText>[number];

/** The text inside a rendered node, with nested text joined together. */
function textOf(node: RenderedNode): string {
  return node.children.map((child) => (typeof child === 'string' ? child : textOf(child))).join('');
}

/** Every line of text on the screen, in order. */
function pageTexts(): string[] {
  return screen.queryAllByText(/[\s\S]/).map(textOf);
}

/** Fails unless some line on the page contains `fragment`. */
function expectPageToShow(fragment: string) {
  expect(pageTexts().some((text) => text.includes(fragment))).toBe(true);
}

/** Fails unless one line on the page contains every fragment. */
function expectOneLineToShow(...fragments: string[]) {
  expect(
    pageTexts().some((text) => fragments.every((fragment) => text.includes(fragment))),
  ).toBe(true);
}

describe('About the estimates (/about, behaviors 8 and 9, criterion 11)', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
  });

  it('starts with the estimates disclaimer (the title is in the header bar)', async () => {
    await render(<About />);
    expect(screen.getByRole('header', { name: 'These are estimates' })).toBeTruthy();
    expect(screen.queryByRole('header', { name: 'About the estimates' })).toBeNull();
    expectPageToShow("aren't medical advice");
  });

  it('shows the time to peak computed from the model', async () => {
    await render(<About />);
    expect(expectedPeakMinutes).toBe(45);
    expectPageToShow(`about ${expectedPeakMinutes} minutes after a drink`);
  });

  it('shows each profile half-life from PROFILES with its source citation', async () => {
    await render(<About />);
    expectOneLineToShow(
      `about ${PROFILES.faster.halfLifeHours} hours`,
      SOURCES.parsonsNeims1978.citation,
    );
    expectOneLineToShow(
      `about ${PROFILES.average.halfLifeHours} hours`,
      SOURCES.lin2022.citation,
      SOURCES.southward2018.citation,
      SOURCES.thorn2012.citation,
    );
    expectOneLineToShow(
      `about ${PROFILES.slower.halfLifeHours} hours`,
      SOURCES.abernethyTodd1985.citation,
    );
  });

  it('says the worked example is for the average profile', async () => {
    await render(<About />);
    expectOneLineToShow(
      'for the average profile',
      `about ${expectedPeakMinutes} minutes after a drink`,
    );
    expectOneLineToShow('for the average profile', `about ${expectedBedtimeMg} mg at bedtime`);
  });

  it('shows the sleep threshold default and the bedtime amount it is derived from', async () => {
    await render(<About />);
    expect(expectedBedtimeMg).toBe(32);
    expectPageToShow(`about ${expectedBedtimeMg} mg at bedtime`);
    expectPageToShow(`rounded down to ${DEFAULT_SLEEP_THRESHOLD_MG} mg`);
    expectPageToShow(`The default of ${DEFAULT_SLEEP_THRESHOLD_MG} mg`);
  });

  it('shows the daily guideline default', async () => {
    await render(<About />);
    expectPageToShow(`cited ${DEFAULT_DAILY_LIMIT_MG} mg a day`);
  });

  it('shows every effect zone boundary', async () => {
    await render(<About />);
    for (const zone of EFFECT_ZONES) {
      expectPageToShow(zone.label);
      expectPageToShow(`${zone.minMg} `);
      if (zone.maxMg !== null) {
        expectPageToShow(`${zone.maxMg} mg`);
      }
    }
  });

  it('shows the setting ranges for the sleep threshold and the daily guideline', async () => {
    await render(<About />);
    const { sleepThresholdMg, dailyLimitMg } = SETTING_LIMITS;
    expectPageToShow(`from ${sleepThresholdMg.min} mg to ${sleepThresholdMg.max} mg`);
    expectPageToShow(`from ${dailyLimitMg.min} mg to ${new Intl.NumberFormat('en-US').format(dailyLimitMg.max)} mg`);
  });

  it('shows a link for every source, with its access date', async () => {
    await render(<About />);
    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(ABOUT_SOURCES.length);
    for (const source of ABOUT_SOURCES) {
      expect(screen.getByRole('link', { name: `${source.citation}: ${source.title}` })).toBeTruthy();
      expectPageToShow(`Accessed ${source.accessed}`);
    }
  });

  it('opens a source through Linking', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const source = ABOUT_SOURCES[0];
    if (source === undefined) {
      throw new Error('The About page has no sources.');
    }
    await render(<About />);
    fireEvent.press(screen.getByRole('link', { name: `${source.citation}: ${source.title}` }));
    expect(openURL).toHaveBeenCalledWith(source.url);
  });
});
