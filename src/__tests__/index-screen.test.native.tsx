// React Native Testing Library reads native host components, so this test runs only
// in jest-expo's iOS and Android projects (the `.test.native.tsx` name). The web
// rendering is checked in the browser test until a web component test is needed.
import { render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import Index from '@/app/index';

// Fixed safe-area insets, so the screen renders the same on every platform.
const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

describe('placeholder index screen', () => {
  it('shows the app name as a header for screen readers', async () => {
    await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <Index />
      </SafeAreaProvider>,
    );

    expect(screen.getByRole('header', { name: 'OverCaffeinated' })).toBeTruthy();
  });

  it('shows the estimates-only disclaimer', async () => {
    await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <Index />
      </SafeAreaProvider>,
    );

    expect(screen.getByText('Caffeine estimates only. Not medical advice.')).toBeTruthy();
  });
});
