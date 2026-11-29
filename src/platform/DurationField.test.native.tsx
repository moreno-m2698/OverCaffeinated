// Native test for the sleep-duration field (feature 004 behavior 1, rule G2, PD7). Hours move by 1
// and minutes by 5. At 24 hours the minutes are 0 and their buttons are disabled. The disabled state
// is read from the host's accessibilityState. The web version's aria-disabled is checked in the
// browser, since react-native-web is not part of this test.
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { SLEEP_MINUTES } from '@/domain/time/sleep';
import { DurationField } from '@/platform/DurationField';

const MAX = SLEEP_MINUTES.max;

/** The host element of a button, found by its accessible name. */
function button(name: string) {
  return screen.getByLabelText(name);
}

/** Presses a button inside act, so the state change lands before the next query. */
async function press(name: string) {
  await act(async () => {
    fireEvent.press(button(name));
  });
}

/**
 * Checks the disabled state on the host element. Pressable folds aria-disabled into the host's
 * accessibilityState, so the native host only exposes accessibilityState.
 */
function expectDisabled(name: string, disabled: boolean) {
  expect(button(name).props.accessibilityState).toEqual(expect.objectContaining({ disabled }));
}

describe('DurationField', () => {
  it('shows the hours and minutes as text', async () => {
    await render(<DurationField label="Sleep duration" value={485} onChange={jest.fn()} />);

    expect(screen.getByText('8 h 5 min')).toBeTruthy();
  });

  it('moves minutes by 5', async () => {
    const onChange = jest.fn();
    await render(<DurationField label="Sleep duration" value={485} onChange={onChange} />);

    await press('Increase minutes');
    expect(onChange).toHaveBeenLastCalledWith(490);

    await press('Decrease minutes');
    expect(onChange).toHaveBeenLastCalledWith(480);
  });

  it('moves hours by 1', async () => {
    const onChange = jest.fn();
    await render(<DurationField label="Sleep duration" value={480} onChange={onChange} />);

    await press('Increase hours');
    expect(onChange).toHaveBeenLastCalledWith(540);

    await press('Decrease hours');
    expect(onChange).toHaveBeenLastCalledWith(420);
  });

  it('disables the decrease buttons at 0 and never reports a value below 0', async () => {
    const onChange = jest.fn();
    await render(<DurationField label="Sleep duration" value={0} onChange={onChange} />);

    expectDisabled('Decrease hours', true);
    expectDisabled('Decrease minutes', true);
    expectDisabled('Increase hours', false);
    expectDisabled('Increase minutes', false);

    await press('Decrease hours');
    await press('Decrease minutes');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('at 24 hours, minutes is 0, both minute buttons are disabled, and increasing hours is disabled', async () => {
    const onChange = jest.fn();
    await render(<DurationField label="Sleep duration" value={MAX} onChange={onChange} />);

    expect(screen.getByText('24 h 0 min')).toBeTruthy();
    expectDisabled('Increase hours', true);
    expectDisabled('Increase minutes', true);
    expectDisabled('Decrease minutes', true);
    expectDisabled('Decrease hours', false);

    await press('Increase hours');
    await press('Increase minutes');
    await press('Decrease minutes');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('increasing hours to 24 forces minutes to 0', async () => {
    const onChange = jest.fn();
    await render(<DurationField label="Sleep duration" value={23 * 60 + 55} onChange={onChange} />);

    await press('Increase hours');
    expect(onChange).toHaveBeenLastCalledWith(MAX);
  });

  it('decreasing hours from 24 gives 23 hours with the minutes kept at 0', async () => {
    const onChange = jest.fn();
    await render(<DurationField label="Sleep duration" value={MAX} onChange={onChange} />);

    await press('Decrease hours');
    expect(onChange).toHaveBeenLastCalledWith(23 * 60);
  });

  it('disables increasing minutes at 55 and keeps the value within range', async () => {
    const onChange = jest.fn();
    await render(<DurationField label="Sleep duration" value={7 * 60 + 55} onChange={onChange} />);

    expectDisabled('Increase minutes', true);
    await press('Increase minutes');
    expect(onChange).not.toHaveBeenCalled();

    await press('Decrease minutes');
    expect(onChange).toHaveBeenLastCalledWith(7 * 60 + 50);
  });

  it.each([0, 5, 55, 60, 7 * 60 + 55, 23 * 60 + 55, MAX])(
    'never reports a value outside SLEEP_MINUTES or off its step, from %p',
    async (start) => {
      const onChange = jest.fn();
      await render(<DurationField label="Sleep duration" value={start} onChange={onChange} />);

      for (const name of ['Decrease hours', 'Increase hours', 'Decrease minutes', 'Increase minutes']) {
        await press(name);
      }

      for (const [minutes] of onChange.mock.calls) {
        expect(minutes).toBeGreaterThanOrEqual(SLEEP_MINUTES.min);
        expect(minutes).toBeLessThanOrEqual(MAX);
        expect(minutes % SLEEP_MINUTES.step).toBe(0);
      }
    },
  );
});
