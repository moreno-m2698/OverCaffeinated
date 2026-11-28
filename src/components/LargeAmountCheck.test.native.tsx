// React Native Testing Library reads native host components, so this test runs only in
// jest-expo's iOS and Android projects (the `.test.native.tsx` name).
import { fireEvent, render, screen } from '@testing-library/react-native';

import { LargeAmountCheck } from '@/components/LargeAmountCheck';

describe('LargeAmountCheck', () => {
  it('asks whether the large amount is right, with the mg grouped for the device', async () => {
    await render(
      <LargeAmountCheck
        caffeineMg={1200}
        confirmLabel="Yes, log it"
        onConfirm={jest.fn()}
        onCancel={jest.fn()}
      />,
    );

    const amount = new Intl.NumberFormat().format(1200);
    expect(screen.getByText(`That's ${amount} mg in one drink. Are you sure?`)).toBeTruthy();
  });

  it('calls onConfirm when the confirm button is pressed', async () => {
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    await render(
      <LargeAmountCheck
        caffeineMg={1200}
        confirmLabel="Yes, save it"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );

    fireEvent.press(screen.getByRole('button', { name: 'Yes, save it' }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('calls onCancel when Go back is pressed', async () => {
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    await render(
      <LargeAmountCheck
        caffeineMg={1200}
        confirmLabel="Yes, log it"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );

    fireEvent.press(screen.getByRole('button', { name: 'Go back' }));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
