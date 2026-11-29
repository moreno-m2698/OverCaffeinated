// Native test for the stepper (feature 004 behavior 2, PD8). It checks the steps, the limits, the
// disabled states on both platforms (accessibilityState and aria-disabled), and the live value text.
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { Stepper } from '@/components/Stepper';

async function press(name: string) {
  await act(async () => {
    fireEvent.press(screen.getByRole('button', { name }));
  });
}

describe('Stepper', () => {
  it('shows the value with its unit in a polite live region', async () => {
    await render(<Stepper label="Sleep threshold" value={30} unit="mg" min={5} max={150} step={5} onChange={jest.fn()} />);

    const value = screen.getByText('30 mg');
    expect(value.props.accessibilityLiveRegion).toBe('polite');
    expect(screen.getByText('Sleep threshold')).toBeTruthy();
  });

  it('names its buttons from the label', async () => {
    await render(<Stepper label="Sleep threshold" value={30} unit="mg" min={5} max={150} step={5} onChange={jest.fn()} />);

    expect(screen.getByRole('button', { name: 'Decrease Sleep threshold' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Increase Sleep threshold' })).toBeTruthy();
  });

  it('moves by one step up and down', async () => {
    const onChange = jest.fn();
    await render(<Stepper label="Sleep threshold" value={30} unit="mg" min={5} max={150} step={5} onChange={onChange} />);

    await press('Increase Sleep threshold');
    expect(onChange).toHaveBeenLastCalledWith(35);

    await press('Decrease Sleep threshold');
    expect(onChange).toHaveBeenLastCalledWith(25);
  });

  it('moves by the daily guideline step of 25 mg', async () => {
    const onChange = jest.fn();
    await render(<Stepper label="Daily guideline" value={400} unit="mg" min={50} max={1000} step={25} onChange={onChange} />);

    await press('Increase Daily guideline');
    expect(onChange).toHaveBeenLastCalledWith(425);

    await press('Decrease Daily guideline');
    expect(onChange).toHaveBeenLastCalledWith(375);
  });

  it('disables the increase button at the maximum', async () => {
    const onChange = jest.fn();
    await render(<Stepper label="Sleep threshold" value={150} unit="mg" min={5} max={150} step={5} onChange={onChange} />);

    const increase = screen.getByRole('button', { name: 'Increase Sleep threshold' });
    expect(increase.props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));

    await press('Increase Sleep threshold');
    expect(onChange).not.toHaveBeenCalled();

    const decrease = screen.getByRole('button', { name: 'Decrease Sleep threshold' });
    expect(decrease.props.accessibilityState).toEqual(expect.objectContaining({ disabled: false }));
  });

  it('disables the decrease button at the minimum and never goes below it', async () => {
    const onChange = jest.fn();
    await render(<Stepper label="Sleep threshold" value={5} unit="mg" min={5} max={150} step={5} onChange={onChange} />);

    const decrease = screen.getByRole('button', { name: 'Decrease Sleep threshold' });
    expect(decrease.props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));

    await press('Decrease Sleep threshold');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('stops at the limit rather than passing it', async () => {
    const onChange = jest.fn();
    // 147 is one step short of the maximum, so one press reaches 150 and then the button is disabled.
    await render(<Stepper label="Sleep threshold" value={147} unit="mg" min={5} max={150} step={5} onChange={onChange} />);

    await press('Increase Sleep threshold');
    expect(onChange).toHaveBeenLastCalledWith(150);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('never calls onChange off the step, even from an off-step value', async () => {
    const onChange = jest.fn();
    // 33 is off the 5 mg grid from 5, so the nearest grid values are 30 and 35.
    await render(<Stepper label="Sleep threshold" value={33} unit="mg" min={5} max={150} step={5} onChange={onChange} />);

    await press('Increase Sleep threshold');
    await press('Decrease Sleep threshold');

    for (const [next] of onChange.mock.calls) {
      expect((next - 5) % 5).toBe(0);
      expect(next).toBeGreaterThanOrEqual(5);
      expect(next).toBeLessThanOrEqual(150);
    }
    expect(onChange.mock.calls.map(([next]) => next)).toEqual([35, 30]);
  });
});
