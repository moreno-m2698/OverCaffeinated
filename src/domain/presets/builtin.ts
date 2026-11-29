// Built-in presets (feature 003 rules P1 and P2, 003b behavior 1).
//
// Every value is cited here and in docs/features/003-drink-logging/research.md
// ("Preset values, confirmed from USDA's dataset files (2026-11-28)" and "Preset caffeine
// content"). The derivation strings are checked by builtin.test.ts, so the numbers and the
// citations can't drift apart.
//
// Rules for editing this file:
// - An ID never changes and is never reused, because logged drinks refer to it (P2).
//   A removed preset's ID is retired, not given to something else.
// - A changed value is a code change with a test, and the research doc changes too (D9).

import type { BuiltinPreset, PresetSource } from '@/domain/presets/types';

const USDA = 'U.S. Department of Agriculture, FoodData Central';
const USDA_URL = (id: number): string => `https://fdc.nal.usda.gov/food-details/${id}/nutrients`;
const USDA_ACCESSED = '2026-11-28';

export const FDA_SPILLING_THE_BEANS = {
  publisher: 'U.S. Food and Drug Administration',
  title: 'Spilling the Beans: How Much Caffeine Is Too Much?',
  url: 'https://www.fda.gov/consumers/consumer-updates/spilling-beans-how-much-caffeine-too-much',
  accessed: '2026-11-27',
  kind: 'official',
} as const;

const RED_BULL_INGREDIENTS: PresetSource = {
  publisher: 'Red Bull',
  title: 'Red Bull Energy Drink ingredients',
  url: 'https://www.redbull.com/us-en/energydrink/red-bull-energy-drink-ingredients-list',
  accessed: '2026-11-27',
  kind: 'manufacturer',
  derivation: 'Manufacturer: 80 mg per 8.4 fl oz can',
};

// The USDA sources, one per FoodData Central record. `usda(id, description, dataset, ...)` builds
// the title as "<description> (FDC <id>, <dataset>)".
function usda(id: number, description: string, dataset: string, derivation: string): PresetSource {
  return {
    publisher: USDA,
    title: `${description} (FDC ${id}, ${dataset})`,
    url: USDA_URL(id),
    accessed: USDA_ACCESSED,
    kind: 'official',
    derivation,
  };
}

export const BUILTIN_PRESETS: readonly BuiltinPreset[] = [
  {
    kind: 'builtin',
    id: 'brewed-coffee-8floz',
    name: 'Brewed coffee',
    caffeineMg: 95,
    servingLabel: '8 fl oz (237 mL)',
    volumeMl: 237,
    sources: [
      usda(
        171890,
        'Beverages, coffee, brewed, prepared with tap water',
        'SR Legacy',
        '40 mg per 100 g × 237 g (cup (8 fl oz)) = 94.8 mg',
      ),
    ],
  },
  {
    kind: 'builtin',
    id: 'espresso-single',
    name: 'Espresso, single shot',
    caffeineMg: 63,
    servingLabel: '1 fl oz (30 mL)',
    volumeMl: 30,
    sources: [
      usda(
        171891,
        'Beverages, coffee, brewed, espresso, restaurant-prepared',
        'SR Legacy',
        '212 mg per 100 g × 29.6 g (fl oz) = 62.75 mg',
      ),
    ],
  },
  {
    kind: 'builtin',
    id: 'espresso-double',
    name: 'Espresso, double shot',
    caffeineMg: 127,
    servingLabel: '2 fl oz (60 mL)',
    volumeMl: 60,
    sources: [
      usda(
        2710378,
        'Coffee, espresso',
        'Survey (FNDDS)',
        '212 mg per 100 g × 60 g (1 espresso cup (2 fl oz)) = 127.2 mg',
      ),
    ],
  },
  {
    kind: 'builtin',
    id: 'decaf-coffee-8floz',
    name: 'Decaf coffee',
    caffeineMg: 15,
    servingLabel: '8 fl oz (237 mL)',
    volumeMl: 237,
    sources: [
      {
        ...FDA_SPILLING_THE_BEANS,
        derivation: 'FDA: decaf typically has 2 to 15 mg per 8 fl oz; the top of the range is used (feature spec D7)',
      },
    ],
  },
  {
    kind: 'builtin',
    id: 'black-tea-8floz',
    name: 'Black tea',
    caffeineMg: 47,
    servingLabel: '8 fl oz (237 mL)',
    volumeMl: 237,
    sources: [
      usda(
        173227,
        'Beverages, tea, black, brewed, prepared with tap water',
        'SR Legacy',
        '20 mg per 100 g × 237 g (cup (8 fl oz)) = 47.4 mg',
      ),
    ],
  },
  {
    kind: 'builtin',
    id: 'green-tea-8floz',
    name: 'Green tea',
    caffeineMg: 25,
    servingLabel: '8 fl oz (237 mL)',
    volumeMl: 237,
    sources: [
      {
        ...FDA_SPILLING_THE_BEANS,
        derivation: '37 mg per 12 fl oz × 8/12 = 24.7 mg',
      },
    ],
  },
  {
    kind: 'builtin',
    id: 'cola-12floz',
    name: 'Cola',
    caffeineMg: 33,
    servingLabel: '12 fl oz can (355 mL)',
    volumeMl: 355,
    sources: [
      usda(
        2710541,
        'Soft drink, cola',
        'Survey (FNDDS)',
        '9 mg per 100 g × 372 g (1 can (12 fl oz)) = 33.48 mg',
      ),
    ],
  },
  {
    kind: 'builtin',
    id: 'diet-cola-12floz',
    name: 'Diet cola',
    caffeineMg: 43,
    servingLabel: '12 fl oz can (355 mL)',
    volumeMl: 355,
    sources: [
      usda(
        2710542,
        'Soft drink, cola, diet',
        'Survey (FNDDS)',
        '12 mg per 100 g × 360 g (1 can (12 fl oz)) = 43.2 mg',
      ),
    ],
  },
  {
    kind: 'builtin',
    id: 'red-bull-8-4floz',
    name: 'Red Bull Energy Drink',
    caffeineMg: 80,
    servingLabel: '8.4 fl oz can (248 mL)',
    volumeMl: 248,
    sources: [RED_BULL_INGREDIENTS],
  },
  {
    kind: 'builtin',
    id: 'dark-chocolate-1oz',
    name: 'Dark chocolate, 70–85% cacao',
    caffeineMg: 23,
    servingLabel: '1 oz (28 g)',
    volumeMl: null,
    sources: [
      usda(
        170273,
        'Chocolate, dark, 70-85% cacao solids',
        'SR Legacy',
        '80 mg per 100 g × 28.35 g (oz) = 22.68 mg',
      ),
    ],
  },
];
