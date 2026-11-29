// Native test for the clock-time field (feature 004 behavior 1, rule G7, PD7). The @expo/ui time
// picker needs the device, so it's a test double that records the props it's given. The picker
// is shown on both platforms, so these tests run in the iOS and Android projects.
import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { formatClockTime } from '@/domain/time/clock';
import { ClockTimeField } from '@/platform/ClockTimeField';

jest.mock('@expo/ui/community/datetime-picker', () => ({
  DateTimePicker: jest.fn(() => null),
}));

const pickerMock = DateTimePicker as jest.MockedFunction<typeof DateTimePicker>;

/** The props of the picker's most recent render. */
function pickerProps() {
  const call = pickerMock.mock.lastCall;
  if (call === undefined) {
    throw new Error('The time picker has not been rendered.');
  }
  return call[0];
}

/** Opens the picker with the field's change button, inside act. */
async function openPicker(label: string) {
  await act(async () => {
    fireEvent.press(screen.getByRole('button', { name: `Change ${label}` }));
  });
}

/** Reports a picked date the way the picker does, inside act. */
async function pick(date: Date) {
  const onValueChange = pickerProps().onValueChange;
  if (onValueChange === undefined) {
    throw new Error('The picker has no onValueChange.');
  }
  await act(async () => {
    onValueChange({ nativeEvent: { timestamp: date.getTime(), utcOffset: 0 } }, date);
  });
}

beforeEach(() => {
  pickerMock.mockClear();
});

describe('ClockTimeField', () => {
  it('shows "Not set" when there is no time', async () => {
    await render(<ClockTimeField label="Bedtime" value={null} onChange={jest.fn()} />);

    expect(screen.getByText('Bedtime')).toBeTruthy();
    expect(screen.getByText('Not set')).toBeTruthy();
  });

  it('shows the time formatted with formatClockTime', async () => {
    await render(
      <ClockTimeField label="Bedtime" value={{ hour: 22, minute: 30 }} onChange={jest.fn()} />,
    );

    expect(screen.getByText(formatClockTime({ hour: 22, minute: 30 }))).toBeTruthy();
    expect(screen.queryByText('Not set')).toBeNull();
  });

  it('does not show the picker until the change button is pressed', async () => {
    await render(
      <ClockTimeField label="Bedtime" value={{ hour: 22, minute: 0 }} onChange={jest.fn()} />,
    );

    expect(pickerMock).not.toHaveBeenCalled();
    await openPicker('Bedtime');
    expect(pickerMock).toHaveBeenCalled();
    expect(pickerProps().mode).toBe('time');
  });

  it('opens the picker at 23:00 when no time is set', async () => {
    await render(<ClockTimeField label="Bedtime" value={null} onChange={jest.fn()} />);

    await openPicker('Bedtime');
    const shown = pickerProps().value;
    expect(shown.getHours()).toBe(23);
    expect(shown.getMinutes()).toBe(0);
  });

  it('rounds an off-step pick to the 5-minute step (23:58 becomes 00:00)', async () => {
    const onChange = jest.fn();
    await render(
      <ClockTimeField label="Bedtime" value={{ hour: 22, minute: 0 }} onChange={onChange} />,
    );

    await openPicker('Bedtime');
    await pick(new Date(2026, 10, 28, 23, 58));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith({ hour: 0, minute: 0 });
  });

  it('passes an on-step pick through unchanged', async () => {
    const onChange = jest.fn();
    await render(
      <ClockTimeField label="Bedtime" value={{ hour: 22, minute: 0 }} onChange={onChange} />,
    );

    await openPicker('Bedtime');
    await pick(new Date(2026, 10, 28, 6, 15));

    expect(onChange).toHaveBeenCalledWith({ hour: 6, minute: 15 });
  });
});
