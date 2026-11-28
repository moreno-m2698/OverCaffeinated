// React Native Testing Library reads native host components, so this test runs only in
// jest-expo's iOS and Android projects (the `.test.native.tsx` name). The persistent storage
// state is a fake behind the usePersistentStorage hook.
import { fireEvent, render, screen } from '@testing-library/react-native';

import { StorageNotice } from '@/components/StorageNotice';
import type { PersistentStorage } from '@/data/StorageProvider';
import type { PersistentStorageStatus } from '@/platform/storagePersistence';

const mockPersistence: PersistentStorage = {
  status: 'denied',
  request: jest.fn(async () => {}),
  dismissed: false,
  dismiss: jest.fn(),
  hasDrinks: true,
};

jest.mock('@/data/StorageProvider', () => ({
  usePersistentStorage: () => mockPersistence,
}));

const NOTICE_TEXT =
  "Your browser hasn't agreed to keep OverCaffeinated's data permanently, so it could clear your data if your device runs low on space.";

function setState(
  status: PersistentStorageStatus | null,
  overrides: Partial<Pick<PersistentStorage, 'hasDrinks' | 'dismissed'>> = {},
) {
  mockPersistence.status = status;
  mockPersistence.hasDrinks = overrides.hasDrinks ?? true;
  mockPersistence.dismissed = overrides.dismissed ?? false;
}

describe('StorageNotice', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setState('denied');
  });

  it('shows when storage is denied and a drink is logged', async () => {
    await render(<StorageNotice />);

    expect(screen.getByLabelText('Storage notice')).toBeTruthy();
    expect(screen.getByText(NOTICE_TEXT)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ask again' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Dismiss' })).toBeTruthy();
  });

  it.each<[string, PersistentStorageStatus | null, Partial<Pick<PersistentStorage, 'hasDrinks' | 'dismissed'>>]>([
    ['granted', 'granted', {}],
    ['unsupported', 'unsupported', {}],
    ['not yet checked', null, {}],
    ['no drink is logged', 'denied', { hasDrinks: false }],
    ['the user dismissed it', 'denied', { dismissed: true }],
  ])('hides when %s', async (_label, status, overrides) => {
    setState(status, overrides);
    await render(<StorageNotice />);

    expect(screen.queryByLabelText('Storage notice')).toBeNull();
    expect(screen.queryByText(NOTICE_TEXT)).toBeNull();
  });

  it('calls request() on Ask again', async () => {
    await render(<StorageNotice />);

    await fireEvent.press(screen.getByRole('button', { name: 'Ask again' }));

    expect(mockPersistence.request).toHaveBeenCalledTimes(1);
    expect(mockPersistence.dismiss).not.toHaveBeenCalled();
  });

  it('calls dismiss() on Dismiss', async () => {
    await render(<StorageNotice />);

    await fireEvent.press(screen.getByRole('button', { name: 'Dismiss' }));

    expect(mockPersistence.dismiss).toHaveBeenCalledTimes(1);
    expect(mockPersistence.request).not.toHaveBeenCalled();
  });
});
