// Native tests for the caffeine chart (feature 005 behavior 4, behavior 6, criterion 9, plan PD2).
// The sample summary is built by hand, so this test doesn't depend on src/domain/dashboard.ts.
// The chart's drawn text lives in react-native-svg's Text nodes, which React Native Testing
// Library's text queries don't search, so these tests read the SvgText and Path nodes directly.
import { render, screen, type RenderResult } from '@testing-library/react-native';

import { CaffeineChart, zoneLabel } from '@/components/CaffeineChart';
import type { CaffeineChartProps } from '@/components/CaffeineChart.types';
import type { DashboardSummary } from '@/domain/dashboard.types';
import { EFFECT_ZONES } from '@/domain/caffeine/thresholds';
import { contrastRatio } from '@/domain/color/contrast';
import type { TimeRange } from '@/domain/types';
import { darkColors, lightColors } from '@/theme/tokens';
import type { ThemeColors } from '@/theme/types';

const HOUR = 60 * 60 * 1000;
const MINUTE = 60 * 1000;
const START = new Date(2026, 10, 28, 7, 0).getTime();
const RANGE: TimeRange = { start: START, end: START + 24 * HOUR };
const NOW = START + 7 * HOUR;
const LABEL = 'Caffeine chart. Now about 120 milligrams, typical alertness range.';

/** A hand-built curve: one sample every 5 minutes across the range, decaying from a 160 mg peak. */
function sampleChart(): DashboardSummary['chart'] {
  const points: { at: number; mg: number }[] = [];
  for (let at = RANGE.start; at <= RANGE.end; at += 5 * MINUTE) {
    const hours = (at - RANGE.start) / HOUR;
    points.push({ at, mg: 160 * Math.pow(2, -hours / 5) });
  }
  return {
    range: RANGE,
    points,
    yMaxMg: 200,
    drinkTimes: [START + 1 * HOUR, START + 5 * HOUR],
  };
}

function props(overrides: Partial<CaffeineChartProps> = {}): CaffeineChartProps {
  return {
    chart: sampleChart(),
    now: NOW,
    sleepWindow: { start: START + 16 * HOUR, end: START + 24 * HOUR },
    thresholdMg: 30,
    zones: EFFECT_ZONES,
    formatTime: (at: number) => `${new Date(at).getHours()}:00`,
    label: LABEL,
    ...overrides,
  };
}

/** Host nodes of one native SVG type (react-native-svg's host components are named RNSVG*). */
function hostNodes(view: RenderResult, hostType: string) {
  return view.root ? view.root.queryAll((node) => node.type === hostType) : [];
}

/** The text inside a React element tree, read from its children props. */
function contentText(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number') {
    return String(value);
  }
  if (Array.isArray(value)) {
    return value.map(contentText).join('');
  }
  if (value && typeof value === 'object' && 'props' in value) {
    return contentText((value as { props: { children?: unknown } }).props.children);
  }
  return '';
}

/** The text drawn in the chart, one string per SVG text node. */
function drawnTexts(view: RenderResult): string[] {
  return hostNodes(view, 'RNSVGText').map((node) => contentText(node.props.children));
}

function dashedPaths(view: RenderResult) {
  return hostNodes(view, 'RNSVGPath').filter((path) => path.props.strokeDasharray !== undefined);
}

function solidPaths(view: RenderResult) {
  return hostNodes(view, 'RNSVGPath').filter((path) => path.props.strokeDasharray === undefined);
}

describe('CaffeineChart', () => {
  it('is an image with the screen-reader label', async () => {
    await render(<CaffeineChart {...props()} />);

    expect(screen.getByRole('img', { name: LABEL })).toBeTruthy();
  });

  it('hides its drawing from screen readers', async () => {
    const view = await render(<CaffeineChart {...props()} />);

    // The drawing sits inside a wrapper that hides its descendants from screen readers. Start
    // from any react-native-svg node, because the root host name differs between platforms.
    const drawing = view.root?.queryAll((node) => typeof node.type === 'string' && node.type.startsWith('RNSVG'))[0];
    let node = drawing?.parent ?? null;
    let hidden = false;
    while (node && !hidden) {
      hidden =
        node.props.accessibilityElementsHidden === true &&
        node.props['aria-hidden'] === true &&
        node.props.importantForAccessibility === 'no-hide-descendants';
      node = node.parent;
    }
    expect(hidden).toBe(true);
    // The drawn text is still in the tree.
    expect(drawnTexts(view)).toContain('Now');
  });

  it('draws the sleep band only when a sleep window is given', async () => {
    const view = await render(<CaffeineChart {...props({ sleepWindow: null })} />);
    expect(drawnTexts(view)).not.toContain('Sleep');
    expect(drawnTexts(view)).not.toContain('30 mg');
  });

  it('draws the sleep band and the threshold when a sleep window is given', async () => {
    const view = await render(<CaffeineChart {...props()} />);
    expect(drawnTexts(view)).toContain('Sleep');
    expect(drawnTexts(view)).toContain('30 mg');
  });

  it('draws a solid and a dashed curve when now is inside the range', async () => {
    const view = await render(<CaffeineChart {...props()} />);

    expect(solidPaths(view)).toHaveLength(1);
    expect(dashedPaths(view)).toHaveLength(1);
    expect(drawnTexts(view)).toContain('projected →');
  });

  it('draws only a solid curve when now is after the range', async () => {
    const view = await render(<CaffeineChart {...props({ now: RANGE.end + HOUR })} />);

    expect(solidPaths(view)).toHaveLength(1);
    expect(dashedPaths(view)).toHaveLength(0);
  });

  it('draws only a dashed curve when now is before the range', async () => {
    const view = await render(<CaffeineChart {...props({ now: RANGE.start - HOUR })} />);

    expect(solidPaths(view)).toHaveLength(0);
    expect(dashedPaths(view)).toHaveLength(1);
  });

  it('labels the zones inside the axis as approximate, with the zone name before any colon', async () => {
    // The axis tops out at 200 mg, so the 400 mg "Very high" zone is left out (C4).
    const view = await render(<CaffeineChart {...props()} />);

    expect(drawnTexts(view)).toContain('Low (approximate)');
    expect(drawnTexts(view)).toContain('Typical alertness range (approximate)');
    expect(drawnTexts(view)).not.toContain('Very high (approximate)');
  });

  it('draws a zone that is inside a taller axis', async () => {
    const view = await render(
      <CaffeineChart
        {...props({ chart: { ...sampleChart(), yMaxMg: 450 } })}
      />,
    );

    expect(drawnTexts(view)).toContain('Very high (approximate)');
  });

  it('shortens a zone label to its name before the colon', () => {
    const veryHigh = EFFECT_ZONES.find((zone) => zone.id === 'very-high');
    expect(veryHigh).toBeDefined();
    expect(zoneLabel(veryHigh!)).toBe('Very high (approximate)');
  });

  it('labels the amount axis in milligrams', async () => {
    const view = await render(<CaffeineChart {...props()} />);

    expect(drawnTexts(view)).toEqual(expect.arrayContaining(['0 mg', '100 mg', '200 mg']));
  });
});

describe('CaffeineChart contrast (criterion 9)', () => {
  const themes: [string, ThemeColors][] = [
    ['light', lightColors],
    ['dark', darkColors],
  ];

  it.each(themes)('%s theme: lines and labels meet their contrast minimums', (_name, colors) => {
    // Lines and graphics need 3:1 (WCAG 1.4.11); body-size text needs 4.5:1 (WCAG 1.4.3).
    for (const token of ['accent', 'warning', 'text', 'border'] as const) {
      expect(contrastRatio(colors[token], colors.background)).toBeGreaterThanOrEqual(3);
    }
    expect(contrastRatio(colors.textMuted, colors.background)).toBeGreaterThanOrEqual(4.5);
  });
});
