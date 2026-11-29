// Native test for the labeled radio group (feature 004 behavior 3, PD9). It checks the radiogroup and
// radio roles, the checked state with explicit aria-checked, and that onChange runs only on a change.
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { ChoiceGroup } from '@/components/ChoiceGroup';

const options = [
  { value: null, label: 'Match my device' },
  { value: 'ml' as const, label: 'Milliliters (mL)' },
  { value: 'floz' as const, label: 'Fluid ounces (fl oz)' },
];

async function press(name: string) {
  await act(async () => {
    fireEvent.press(screen.getByRole('radio', { name }));
  });
}

describe('ChoiceGroup', () => {
  it('is a labeled radiogroup with one radio per option', async () => {
    await render(<ChoiceGroup label="Volume unit" options={options} value={null} onChange={jest.fn()} />);

    expect(screen.getByLabelText('Volume unit').props.accessibilityRole).toBe('radiogroup');
    expect(screen.getAllByRole('radio')).toHaveLength(3);
  });

  it('marks only the current value as checked', async () => {
    await render(<ChoiceGroup label="Volume unit" options={options} value="ml" onChange={jest.fn()} />);

    expect(screen.getByRole('radio', { name: 'Milliliters (mL)' }).props.accessibilityState).toEqual({ checked: true });
    expect(screen.getByRole('radio', { name: 'Fluid ounces (fl oz)' }).props.accessibilityState).toEqual({ checked: false });
  });

  it('treats a null value as the match-device option', async () => {
    await render(<ChoiceGroup label="Volume unit" options={options} value={null} onChange={jest.fn()} />);

    expect(screen.getByRole('radio', { name: 'Match my device' }).props.accessibilityState).toEqual({ checked: true });
  });

  it('calls onChange with the picked value', async () => {
    const onChange = jest.fn();
    await render(<ChoiceGroup label="Volume unit" options={options} value={null} onChange={onChange} />);

    await press('Fluid ounces (fl oz)');

    expect(onChange).toHaveBeenCalledWith('floz');
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('does not call onChange when the checked option is pressed again', async () => {
    const onChange = jest.fn();
    await render(<ChoiceGroup label="Volume unit" options={options} value="ml" onChange={onChange} />);

    await press('Milliliters (mL)');

    expect(onChange).not.toHaveBeenCalled();
  });
});
