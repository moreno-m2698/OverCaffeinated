// React Native Testing Library reads native host components, so this test runs only in
// jest-expo's iOS and Android projects (the `.test.native.tsx` name). The volume unit and the
// decimal separator are fixed through mocks, so the tests don't depend on the machine's locale.
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { PresetForm } from '@/components/PresetForm';
import type { NewUserPreset } from '@/data/types';
import { useVolumeUnit } from '@/data/useVolumeUnit';
import type { UserPreset } from '@/domain/presets/types';
import { useDecimalSeparator } from '@/platform/locale';

jest.mock('@/data/useVolumeUnit', () => ({
  useVolumeUnit: jest.fn(() => 'ml'),
}));

jest.mock('@/platform/locale', () => ({
  useDecimalSeparator: jest.fn(() => '.'),
}));

jest.mock('@/platform/announce', () => ({
  announce: jest.fn(),
}));

const NAME_EMPTY = 'Enter a name for this drink.';
const NAME_TOO_LONG = 'The name is 61 characters. Use 60 or fewer.';

beforeEach(() => {
  (useVolumeUnit as jest.Mock).mockReturnValue('ml');
  (useDecimalSeparator as jest.Mock).mockReturnValue('.');
});

async function type(label: string, text: string) {
  await act(async () => {
    fireEvent.changeText(screen.getByLabelText(label), text);
  });
}

async function press(name: string) {
  await act(async () => {
    fireEvent.press(screen.getByRole('button', { name }));
  });
}

function saveButton() {
  return screen.getByRole('button', { name: 'Save' });
}

async function renderForm(
  onSave = jest.fn(async (_p: NewUserPreset) => undefined),
  initial?: UserPreset,
) {
  await render(<PresetForm initial={initial} onSave={onSave} saveLabel="Save" />);
  return onSave;
}

const stored: UserPreset = {
  kind: 'user',
  id: 'preset-1',
  name: 'Cold brew',
  caffeineMg: 160,
  servingLabel: '16 fl oz',
  volumeMl: 473.18,
  mgPer100ml: 33.81,
  createdAt: 1,
  updatedAt: 1,
  deletedAt: null,
};

describe('PresetForm', () => {
  it('keeps Save disabled until the name and the amount are both valid', async () => {
    await renderForm();
    expect(saveButton().props.accessibilityState).toEqual({ disabled: true });

    await type('Name', 'Morning brew');
    expect(saveButton().props.accessibilityState).toEqual({ disabled: true });

    await type('Caffeine (mg)', '120');
    expect(saveButton().props.accessibilityState).toEqual({ disabled: false });
  });

  it('shows an empty-name error in words once the name was touched', async () => {
    await renderForm();
    expect(screen.queryByText(NAME_EMPTY)).toBeNull();

    await type('Name', 'A');
    await type('Name', '');
    expect(screen.getByText(NAME_EMPTY)).toBeTruthy();
  });

  it('shows a too-long name error in words and keeps Save disabled', async () => {
    await renderForm();
    await type('Caffeine (mg)', '120');
    await type('Name', 'x'.repeat(61));

    expect(screen.getByText(NAME_TOO_LONG)).toBeTruthy();
    expect(saveButton().props.accessibilityState).toEqual({ disabled: true });
  });

  it('saves 120 mg directly with a null serving label when none is entered', async () => {
    const onSave = await renderForm();
    await type('Name', 'Morning brew');
    await type('Caffeine (mg)', '120');
    await press('Save');

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith({
      name: 'Morning brew',
      servingLabel: null,
      caffeineMg: 120,
    });
    expect(screen.queryByRole('button', { name: 'Yes, save it' })).toBeNull();
  });

  it('trims the name and serving label before saving', async () => {
    const onSave = await renderForm();
    await type('Name', '  Morning brew  ');
    await type('Serving (optional)', ' 12 oz ');
    await type('Caffeine (mg)', '120');
    await press('Save');

    expect(onSave).toHaveBeenCalledWith({
      name: 'Morning brew',
      servingLabel: '12 oz',
      caffeineMg: 120,
    });
  });

  it('shows the large-amount check at 1,200 mg, and Go back saves nothing', async () => {
    const onSave = await renderForm();
    await type('Name', 'Huge cup');
    await type('Caffeine (mg)', '1200');
    await press('Save');

    expect(screen.getByText("That's 1,200 mg in one drink. Are you sure?")).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();

    await press('Go back');
    expect(onSave).not.toHaveBeenCalled();
    expect(saveButton()).toBeTruthy();
  });

  it('saves a 1,200 mg preset when the user confirms with Yes, save it', async () => {
    const onSave = await renderForm();
    await type('Name', 'Huge cup');
    await type('Caffeine (mg)', '1200');
    await press('Save');
    await press('Yes, save it');

    expect(onSave).toHaveBeenCalledWith({ name: 'Huge cup', servingLabel: null, caffeineMg: 1200 });
  });

  it('saves 999 mg directly, without the check', async () => {
    const onSave = await renderForm();
    await type('Name', 'Strong tea');
    await type('Caffeine (mg)', '999');
    await press('Save');

    expect(onSave).toHaveBeenCalledWith({ name: 'Strong tea', servingLabel: null, caffeineMg: 999 });
    expect(screen.queryByRole('button', { name: 'Yes, save it' })).toBeNull();
  });

  it('shows the large-amount check at exactly 1,000 mg', async () => {
    const onSave = await renderForm();
    await type('Name', 'Edge');
    await type('Caffeine (mg)', '1000');
    await press('Save');

    expect(screen.getByText("That's 1,000 mg in one drink. Are you sure?")).toBeTruthy();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('saves an edited volume-mode preset with its exact stored values when nothing changed', async () => {
    const onSave = await renderForm(undefined, stored);
    await press('Save');

    expect(onSave).toHaveBeenCalledWith({
      name: 'Cold brew',
      servingLabel: '16 fl oz',
      volumeMl: 473.18,
      mgPer100ml: 33.81,
    });
  });
});
