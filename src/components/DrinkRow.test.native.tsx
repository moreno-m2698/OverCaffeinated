// React Native Testing Library reads native host components, so this test runs only in
// jest-expo's iOS and Android projects (the `.test.native.tsx` name).
import { fireEvent, render, screen } from '@testing-library/react-native';

import { DrinkRow } from '@/components/DrinkRow';
import type { DrinkEntry } from '@/data/types';

const takenAt = new Date(2026, 10, 28, 9, 15).getTime();
// The same format the row uses, so the test doesn't depend on the machine's locale.
const time = new Date(takenAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

function drink(overrides: Partial<DrinkEntry> = {}): DrinkEntry {
  return {
    id: 'drink-1',
    name: 'Brewed coffee',
    caffeineMg: 95.4,
    takenAt,
    presetId: 'brewed-coffee',
    servingLabel: '8 fl oz (237 mL)',
    volumeMl: null,
    mgPer100ml: null,
    createdAt: takenAt,
    updatedAt: takenAt,
    deletedAt: null,
    ...overrides,
  };
}

async function renderRow(entry: DrinkEntry) {
  const handlers = { onLogAgain: jest.fn(), onEdit: jest.fn(), onDelete: jest.fn() };
  await render(<DrinkRow drink={entry} {...handlers} />);
  return handlers;
}

describe('DrinkRow', () => {
  it('reads the whole row as one sentence, with the serving label', async () => {
    await renderRow(drink());

    expect(
      screen.getByLabelText(`Brewed coffee, 8 fl oz (237 mL), 95 milligrams, ${time}`),
    ).toBeTruthy();
  });

  it('leaves the serving label out of the sentence when there is none', async () => {
    await renderRow(drink({ servingLabel: null, name: 'Custom drink' }));

    expect(screen.getByLabelText(`Custom drink, 95 milligrams, ${time}`)).toBeTruthy();
  });

  it('shows the time, the name, and the whole mg', async () => {
    await renderRow(drink());

    expect(screen.getByText(time)).toBeTruthy();
    expect(screen.getByText('Brewed coffee')).toBeTruthy();
    expect(screen.getByText('8 fl oz (237 mL)')).toBeTruthy();
    expect(screen.getByText('95 mg')).toBeTruthy();
  });

  it('labels each button with the drink name and calls its handler', async () => {
    const handlers = await renderRow(drink());

    await fireEvent.press(screen.getByRole('button', { name: 'Log Brewed coffee again' }));
    expect(handlers.onLogAgain).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByRole('button', { name: 'Edit Brewed coffee' }));
    expect(handlers.onEdit).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByRole('button', { name: 'Delete Brewed coffee' }));
    expect(handlers.onDelete).toHaveBeenCalledTimes(1);
  });
});
