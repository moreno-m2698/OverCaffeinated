import { BUILTIN_PRESETS } from '@/domain/presets/builtin';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

describe('BUILTIN_PRESETS (feature 003 P1, 003b criteria 1 and 2)', () => {
  it('has unique IDs', () => {
    const ids = BUILTIN_PRESETS.map((preset) => preset.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('has a caffeine amount above 0 for every preset', () => {
    for (const preset of BUILTIN_PRESETS) {
      expect(preset.caffeineMg).toBeGreaterThan(0);
    }
  });

  it('has at least one source with an https URL and an ISO 8601 date for every preset', () => {
    for (const preset of BUILTIN_PRESETS) {
      expect(preset.sources.length).toBeGreaterThan(0);
      for (const source of preset.sources) {
        expect(source.url.startsWith('https://')).toBe(true);
        expect(source.accessed).toMatch(ISO_DATE);
        expect(Number.isNaN(Date.parse(source.accessed))).toBe(false);
      }
    }
  });

  it('marks Red Bull as a manufacturer source and every other source as official', () => {
    for (const preset of BUILTIN_PRESETS) {
      for (const source of preset.sources) {
        if (preset.id === 'red-bull-8-4floz') {
          expect(source.kind).toBe('manufacturer');
        } else {
          expect(source.kind).toBe('official');
        }
      }
    }
  });

  it('has the 10 presets in catalog order, with the confirmed values', () => {
    expect(
      BUILTIN_PRESETS.map((preset) => [preset.id, preset.name, preset.servingLabel, preset.caffeineMg, preset.volumeMl]),
    ).toEqual([
      ['brewed-coffee-8floz', 'Brewed coffee', '8 fl oz (237 mL)', 95, 237],
      ['espresso-single', 'Espresso, single shot', '1 fl oz (30 mL)', 63, 30],
      ['espresso-double', 'Espresso, double shot', '2 fl oz (60 mL)', 127, 60],
      ['decaf-coffee-8floz', 'Decaf coffee', '8 fl oz (237 mL)', 15, 237],
      ['black-tea-8floz', 'Black tea', '8 fl oz (237 mL)', 47, 237],
      ['green-tea-8floz', 'Green tea', '8 fl oz (237 mL)', 25, 237],
      ['cola-12floz', 'Cola', '12 fl oz can (355 mL)', 33, 355],
      ['diet-cola-12floz', 'Diet cola', '12 fl oz can (355 mL)', 43, 355],
      ['red-bull-8-4floz', 'Red Bull Energy Drink', '8.4 fl oz can (248 mL)', 80, 248],
      ['dark-chocolate-1oz', 'Dark chocolate, 70–85% cacao', '1 oz (28 g)', 23, null],
    ]);
  });

  describe('USDA derivations recompute to the stated values', () => {
    const DERIVATION = /([\d.]+) mg per 100 g × ([\d.]+) g/;
    const STATED = /= ([\d.]+) mg$/;

    const usdaPresets = BUILTIN_PRESETS.flatMap((preset) =>
      preset.sources
        .filter((source) => DERIVATION.test(source.derivation ?? ''))
        .map((source) => ({ id: preset.id, caffeineMg: preset.caffeineMg, derivation: source.derivation ?? '' })),
    );

    it('finds a derivation for each USDA-based preset', () => {
      expect(usdaPresets.map((entry) => entry.id)).toEqual([
        'brewed-coffee-8floz',
        'espresso-single',
        'espresso-double',
        'black-tea-8floz',
        'cola-12floz',
        'diet-cola-12floz',
        'dark-chocolate-1oz',
      ]);
    });

    it.each(usdaPresets.map((entry) => [entry.id, entry.caffeineMg, entry.derivation]))(
      '%s: the stated mg rounds from the derivation numbers',
      (_id, caffeineMg, derivation) => {
        const match = DERIVATION.exec(derivation as string);
        const stated = STATED.exec(derivation as string);
        expect(match).not.toBeNull();
        expect(stated).not.toBeNull();

        const mgPer100g = Number(match![1]);
        const grams = Number(match![2]);
        const exact = (mgPer100g * grams) / 100;

        expect(Math.round(exact)).toBe(caffeineMg);
        expect(Number(stated![1])).toBeCloseTo(exact, 2);
      },
    );
  });
});
