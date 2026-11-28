// React Native Testing Library reads native host components, so this test runs only in
// jest-expo's iOS and Android projects (the `.test.native.tsx` name).
import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { StorageErrorScreen } from '@/components/StorageErrorScreen';
import type { StorageErrorKind } from '@/data/types';

// Fixed safe-area insets, so the screen renders the same on every platform.
const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

const NEWER =
  'This data was saved by a newer version of OverCaffeinated. Reload or update the app.';
const UNAVAILABLE =
  "OverCaffeinated couldn't open its storage. It may already be open in another tab, or this may be a private window, where browsers block storage. Close other OverCaffeinated tabs or use a normal window, then try again.";
const UNKNOWN = "OverCaffeinated couldn't open its storage. Your data hasn't been changed.";

async function renderScreen(props: {
  kind: StorageErrorKind;
  errorText?: string;
  onRetry?: () => void;
}) {
  await render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <StorageErrorScreen
        kind={props.kind}
        errorText={props.errorText ?? 'Database version 3 is newer'}
        onRetry={props.onRetry ?? (() => {})}
      />
    </SafeAreaProvider>,
  );
}

describe('StorageErrorScreen', () => {
  it('shows the storage problem heading with the header role', async () => {
    await renderScreen({ kind: 'unknown' });

    expect(screen.getByRole('header', { name: 'Storage problem' })).toBeTruthy();
  });

  it('shows the newer-database explanation', async () => {
    await renderScreen({ kind: 'newer-database' });

    expect(screen.getByText(NEWER)).toBeTruthy();
    expect(screen.queryByText(UNAVAILABLE)).toBeNull();
    expect(screen.queryByText(UNKNOWN)).toBeNull();
  });

  it('shows the storage-unavailable explanation', async () => {
    await renderScreen({ kind: 'storage-unavailable' });

    expect(screen.getByText(UNAVAILABLE)).toBeTruthy();
    expect(screen.queryByText(NEWER)).toBeNull();
    expect(screen.queryByText(UNKNOWN)).toBeNull();
  });

  it('shows the unknown explanation', async () => {
    await renderScreen({ kind: 'unknown' });

    expect(screen.getByText(UNKNOWN)).toBeTruthy();
    expect(screen.queryByText(NEWER)).toBeNull();
    expect(screen.queryByText(UNAVAILABLE)).toBeNull();
  });

  it('shows the technical error text', async () => {
    await renderScreen({ kind: 'unknown', errorText: 'disk I/O error' });

    expect(screen.getByText('disk I/O error')).toBeTruthy();
  });

  it('has a labeled Try again button', async () => {
    await renderScreen({ kind: 'unknown' });

    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });

  it('calls onRetry when Try again is pressed', async () => {
    const onRetry = jest.fn();
    await renderScreen({ kind: 'unknown', onRetry });

    fireEvent.press(screen.getByRole('button', { name: 'Try again' }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
