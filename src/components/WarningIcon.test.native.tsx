// Native tests for the warning icon (feature 005 PD4). The first case also checks that
// react-native-svg renders under Jest, which the chart depends on (plan T2).
import { render, type RenderResult } from '@testing-library/react-native';
import { processColor } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { WarningIcon } from '@/components/WarningIcon';
import { darkColors, lightColors } from '@/theme/tokens';

describe('react-native-svg under Jest', () => {
  it('renders an Svg with a Path without throwing', async () => {
    const view = await render(
      <Svg>
        <Path d="M0 0L1 1" />
      </Svg>,
    );

    expect(view.toJSON()).toBeTruthy();
    expect(view.root?.queryAll((node) => node.type === 'RNSVGPath').length).toBeGreaterThan(0);
  });
});

/** The fill of each drawn path, as react-native-svg passes it to the native view (its payload). */
function pathFills(view: RenderResult): unknown[] {
  return view.root
    ? view.root
        .queryAll((node) => node.type === 'RNSVGPath')
        .map((node) => (node.props.fill as { payload?: unknown } | undefined)?.payload)
    : [];
}

/** react-native-svg converts a color to the native form, so compare converted colors. */
function nativeColor(hex: string): unknown {
  return processColor(hex);
}

describe('WarningIcon', () => {
  it('is hidden from screen readers', async () => {
    const view = await render(<WarningIcon />);

    const wrapper = view.root?.queryAll(
      (node) => node.props.importantForAccessibility === 'no-hide-descendants',
      { includeSelf: true },
    )[0];
    expect(wrapper).toBeDefined();
    expect(wrapper?.props.accessibilityElementsHidden).toBe(true);
    expect(wrapper?.props['aria-hidden']).toBe(true);
  });

  it('draws the triangle in the given color', async () => {
    const view = await render(<WarningIcon color="#123456" />);

    expect(pathFills(view)[0]).toEqual(nativeColor('#123456'));
  });

  it('defaults to the theme warning color', async () => {
    // The test environment's color scheme decides between the two themes.
    const view = await render(<WarningIcon />);

    expect([nativeColor(lightColors.warning), nativeColor(darkColors.warning)]).toContainEqual(
      pathFills(view)[0],
    );
  });
});
