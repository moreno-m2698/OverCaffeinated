// React Native Testing Library reads native host components, so this test runs only in
// jest-expo's iOS and Android projects (the `.test.native.tsx` name). The decimal separator is
// fixed through a mock of the locale adapter, so the tests don't depend on the machine's locale.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { Pressable, Text } from 'react-native';

import { type CaffeineAmount, CaffeineAmountInput } from '@/components/CaffeineAmountInput';
import { useDecimalSeparator } from '@/platform/locale';

jest.mock('@/platform/locale', () => ({
  useDecimalSeparator: jest.fn(() => '.'),
}));

const useDecimalSeparatorMock = useDecimalSeparator as jest.MockedFunction<
  typeof useDecimalSeparator
>;

const INVALID = 'Enter a number like 95 or 1.5';
const NOT_ABOVE_ZERO = 'Enter an amount above 0';

beforeEach(() => {
  useDecimalSeparatorMock.mockReturnValue('.');
});

/** Returns the value of a text field, read from its host props. */
function fieldValue(label: string): string {
  return screen.getByLabelText(label).props.value;
}

function radio(name: string) {
  return screen.getByRole('radio', { name });
}

/** Presses an element inside act, so React applies the state change before the next query. */
async function press(element: ReturnType<typeof radio>) {
  await act(async () => {
    fireEvent.press(element);
  });
}

/** Types into a field inside act. The field is looked up by its label, as a screen reader would. */
async function type(label: string, text: string) {
  await act(async () => {
    fireEvent.changeText(screen.getByLabelText(label), text);
  });
}

describe('CaffeineAmountInput', () => {
  it('starts in total mode with the total radio checked', async () => {
    await render(
      <CaffeineAmountInput value={null} onChange={jest.fn()} unit="ml" />,
    );

    expect(screen.getByLabelText('How to enter caffeine').props.accessibilityRole).toBe('radiogroup');
    expect(radio('Total').props.accessibilityState).toEqual({ checked: true });
    expect(radio('Volume × concentration').props.accessibilityState).toEqual({ checked: false });
    expect(screen.getByLabelText('Caffeine (mg)')).toBeTruthy();
  });

  it('marks the volume radio as checked after it is pressed', async () => {
    await render(<CaffeineAmountInput value={null} onChange={jest.fn()} unit="ml" />);

    await press(radio('Volume × concentration'));

    expect(radio('Volume × concentration').props.accessibilityState).toEqual({ checked: true });
    expect(radio('Total').props.accessibilityState).toEqual({ checked: false });
  });

  it('reports a total in mg', async () => {
    const onChange = jest.fn();
    await render(<CaffeineAmountInput value={null} onChange={onChange} unit="ml" />);

    await type('Caffeine (mg)', '95');

    expect(onChange).toHaveBeenLastCalledWith({ mode: 'total', caffeineMg: 95 });
  });

  it('uses decimal input props for the total field', async () => {
    await render(<CaffeineAmountInput value={null} onChange={jest.fn()} unit="ml" />);

    const input = screen.getByLabelText('Caffeine (mg)');
    expect(input.props.inputMode).toBe('decimal');
    expect(input.props.keyboardType).toBe('decimal-pad');
  });

  it('shows 16 fl oz at 10 mg per fl oz as = 160 mg and reports 473.18 mL at 33.81 mg per 100 mL', async () => {
    const onChange = jest.fn();
    await render(<CaffeineAmountInput value={null} onChange={onChange} unit="floz" />);

    await press(radio('Volume × concentration'));
    await type('Volume (fl oz)', '16');
    await type('Caffeine per fl oz', '10');

    expect(screen.getByText('= 160 mg')).toBeTruthy();
    const reported = onChange.mock.lastCall?.[0] as CaffeineAmount;
    expect(reported.mode).toBe('volume');
    if (reported.mode === 'volume') {
      expect(reported.volumeMl).toBeCloseTo(473.18, 1);
      expect(reported.mgPer100ml).toBeCloseTo(33.81, 1);
    }
  });

  it('shows 250 mL at 32 mg per 100 mL as = 80 mg', async () => {
    const onChange = jest.fn();
    await render(<CaffeineAmountInput value={null} onChange={onChange} unit="ml" />);

    await press(radio('Volume × concentration'));
    await type('Volume (mL)', '250');
    await type('Caffeine per 100 mL', '32');

    expect(screen.getByText('= 80 mg')).toBeTruthy();
    expect(onChange).toHaveBeenLastCalledWith({
      mode: 'volume',
      volumeMl: 250,
      mgPer100ml: 32,
    });
  });

  it('shows an error in words and reports null for invalid text', async () => {
    const onChange = jest.fn();
    await render(<CaffeineAmountInput value={null} onChange={onChange} unit="ml" />);

    await type('Caffeine (mg)', 'abc');

    expect(screen.getByText(INVALID)).toBeTruthy();
    expect(screen.getByLabelText('Caffeine (mg)').props.accessibilityHint).toBe(INVALID);
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it('shows the comma example and accepts a decimal comma when the locale uses one', async () => {
    useDecimalSeparatorMock.mockReturnValue(',');
    const onChange = jest.fn();
    await render(<CaffeineAmountInput value={null} onChange={onChange} unit="ml" />);

    await type('Caffeine (mg)', '1,5');
    expect(onChange).toHaveBeenLastCalledWith({ mode: 'total', caffeineMg: 1.5 });

    await type('Caffeine (mg)', '1.5');
    expect(screen.getByText('Enter a number like 95 or 1,5')).toBeTruthy();
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it('shows "above 0" for zero and for negative amounts, and reports null', async () => {
    const onChange = jest.fn();
    await render(<CaffeineAmountInput value={null} onChange={onChange} unit="ml" />);

    await type('Caffeine (mg)', '0');
    expect(screen.getByText(NOT_ABOVE_ZERO)).toBeTruthy();
    expect(onChange).toHaveBeenLastCalledWith(null);

    await type('Caffeine (mg)', '-5');
    expect(screen.getByText(NOT_ABOVE_ZERO)).toBeTruthy();
    expect(screen.queryByText(INVALID)).toBeNull();
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it('shows no error for an untouched empty field, and an error once it was cleared', async () => {
    const onChange = jest.fn();
    await render(<CaffeineAmountInput value={null} onChange={onChange} unit="ml" />);

    expect(screen.queryByText(NOT_ABOVE_ZERO)).toBeNull();

    await type('Caffeine (mg)', '95');
    await type('Caffeine (mg)', '');

    expect(screen.getByText(NOT_ABOVE_ZERO)).toBeTruthy();
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it('keeps a trailing decimal point while it is being typed', async () => {
    const onChange = jest.fn();
    await render(<CaffeineAmountInput value={null} onChange={onChange} unit="ml" />);

    await type('Caffeine (mg)', '1.');

    expect(fieldValue('Caffeine (mg)')).toBe('1.');
    expect(onChange).toHaveBeenLastCalledWith({ mode: 'total', caffeineMg: 1 });
  });

  it('shows a value given from outside, with one decimal place', async () => {
    await render(
      <CaffeineAmountInput
        value={{ mode: 'total', caffeineMg: 95 }}
        onChange={jest.fn()}
        unit="ml"
      />,
    );

    expect(fieldValue('Caffeine (mg)')).toBe('95');
  });

  it('converts an outside volume value to fl oz when the unit is fl oz', async () => {
    await render(
      <CaffeineAmountInput
        value={{ mode: 'volume', volumeMl: 473.176, mgPer100ml: 33.8124 }}
        onChange={jest.fn()}
        unit="floz"
      />,
    );

    expect(fieldValue('Volume (fl oz)')).toBe('16');
    expect(fieldValue('Caffeine per fl oz')).toBe('10');
    expect(screen.getByText('= 160 mg')).toBeTruthy();
  });

  it('updates the shown value when the parent gives a new value from outside', async () => {
    function Parent() {
      const [value, setValue] = useState<CaffeineAmount | null>({ mode: 'total', caffeineMg: 95 });
      return (
        <>
          <CaffeineAmountInput value={value} onChange={setValue} unit="ml" />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Load 63"
            onPress={() => setValue({ mode: 'total', caffeineMg: 63 })}>
            <Text>Load 63</Text>
          </Pressable>
        </>
      );
    }

    await render(<Parent />);
    expect(fieldValue('Caffeine (mg)')).toBe('95');

    await press(screen.getByRole('button', { name: 'Load 63' }));

    expect(fieldValue('Caffeine (mg)')).toBe('63');
  });

  it('switching from volume to total pre-fills the computed total, and switching back clears volume', async () => {
    const onChange = jest.fn();
    await render(<CaffeineAmountInput value={null} onChange={onChange} unit="floz" />);

    await press(radio('Volume × concentration'));
    await type('Volume (fl oz)', '16');
    await type('Caffeine per fl oz', '10');

    await press(radio('Total'));

    expect(fieldValue('Caffeine (mg)')).toBe('160');
    expect(onChange).toHaveBeenLastCalledWith({ mode: 'total', caffeineMg: 160 });

    await press(radio('Volume × concentration'));

    expect(fieldValue('Volume (fl oz)')).toBe('');
    expect(fieldValue('Caffeine per fl oz')).toBe('');
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it('never reports a stored value just because it is shown', async () => {
    const onChange = jest.fn();
    await render(
      <CaffeineAmountInput
        value={{ mode: 'volume', volumeMl: 473.176, mgPer100ml: 33.8124 }}
        onChange={onChange}
        unit="ml"
      />,
    );

    expect(fieldValue('Volume (mL)')).toBe('473.2');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('keeps the exact concentration when only the volume is edited', async () => {
    const onChange = jest.fn();
    await render(
      <CaffeineAmountInput
        value={{ mode: 'volume', volumeMl: 473.176, mgPer100ml: 33.8124 }}
        onChange={onChange}
        unit="ml"
      />,
    );

    await type('Volume (mL)', '250');

    expect(onChange).toHaveBeenLastCalledWith({
      mode: 'volume',
      volumeMl: 250,
      mgPer100ml: 33.8124,
    });
  });

  it('reports a stored total unchanged when nothing is edited, and the typed value once retyped', async () => {
    const onChange = jest.fn();
    await render(
      <CaffeineAmountInput
        value={{ mode: 'total', caffeineMg: 94.85 }}
        onChange={onChange}
        unit="ml"
      />,
    );

    expect(fieldValue('Caffeine (mg)')).toBe('94.9');
    expect(onChange).not.toHaveBeenCalled();

    await type('Caffeine (mg)', '94.8');
    expect(onChange).toHaveBeenLastCalledWith({ mode: 'total', caffeineMg: 94.8 });

    await type('Caffeine (mg)', '94.9');
    expect(onChange).toHaveBeenLastCalledWith({ mode: 'total', caffeineMg: 94.9 });
  });

  it('labels the volume fields in mL when the unit is mL', async () => {
    await render(<CaffeineAmountInput value={null} onChange={jest.fn()} unit="ml" />);

    await press(radio('Volume × concentration'));

    expect(screen.getByLabelText('Volume (mL)')).toBeTruthy();
    expect(screen.getByLabelText('Caffeine per 100 mL')).toBeTruthy();
  });
});
