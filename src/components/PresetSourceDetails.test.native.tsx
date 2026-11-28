// React Native Testing Library reads native host components, so this test runs only in
// jest-expo's iOS and Android projects (the `.test.native.tsx` name).
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';

import { PresetSourceDetails } from '@/components/PresetSourceDetails';
import { BUILTIN_PRESETS } from '@/domain/presets/builtin';

const redBull = BUILTIN_PRESETS.find((p) => p.id === 'red-bull-8-4floz');
const brewed = BUILTIN_PRESETS.find((p) => p.id === 'brewed-coffee-8floz');

if (redBull === undefined || brewed === undefined) {
  throw new Error('The test presets are missing from BUILTIN_PRESETS.');
}

afterEach(() => {
  jest.restoreAllMocks();
});

describe('PresetSourceDetails', () => {
  it('shows the serving, the caffeine amount, and each source', async () => {
    await render(<PresetSourceDetails preset={brewed} />);

    expect(screen.getByText('Serving: 8 fl oz (237 mL)')).toBeTruthy();
    expect(screen.getByText('Caffeine: 95 mg')).toBeTruthy();
    expect(screen.getByText('U.S. Department of Agriculture, FoodData Central')).toBeTruthy();
    expect(screen.getByText('Accessed 2026-11-28')).toBeTruthy();
    expect(
      screen.getByText(
        "How it's worked out: 40 mg per 100 g × 237 g (cup (8 fl oz)) = 94.8 mg",
      ),
    ).toBeTruthy();
  });

  it('omits the derivation line when a source has none', async () => {
    const source = redBull.sources[0]!;
    const withoutDerivation = { ...redBull, sources: [{ ...source, derivation: undefined }] };
    await render(<PresetSourceDetails preset={withoutDerivation} />);

    expect(screen.queryByText(/How it's worked out/)).toBeNull();
    expect(screen.getByText(source.title)).toBeTruthy();
  });

  it('opens the source URL through Linking when "Open source" is pressed', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await render(<PresetSourceDetails preset={redBull} />);

    const link = screen.getByRole('link', {
      name: 'Open source: Red Bull Energy Drink ingredients',
    });
    await act(async () => {
      fireEvent.press(link);
    });

    expect(openURL).toHaveBeenCalledWith(redBull.sources[0]!.url);
  });
});
