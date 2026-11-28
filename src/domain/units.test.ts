import {
  ML_PER_US_FLOZ,
  concentrationFromPer100ml,
  concentrationToPer100ml,
  fromMl,
  toMl,
  totalMg,
} from '@/domain/units';

describe('units (feature 003 P3, 003b B1)', () => {
  it('uses 1 US fl oz = 29.5735 mL', () => {
    expect(ML_PER_US_FLOZ).toBe(29.5735);
  });

  it('converts volumes in both directions', () => {
    expect(toMl(16, 'floz')).toBeCloseTo(473.176, 6);
    expect(toMl(250, 'ml')).toBe(250);
    expect(fromMl(473.176, 'floz')).toBeCloseTo(16, 6);
    expect(fromMl(250, 'ml')).toBe(250);
  });

  it('computes total mg as volume × concentration per 100 mL', () => {
    expect(totalMg(250, 32)).toBe(80);
    expect(totalMg(473.176, 1000 / ML_PER_US_FLOZ)).toBeCloseTo(160, 6);
  });

  it('shows 16 fl oz at 10 mg per fl oz as 473.176 mL at about 33.81 mg per 100 mL, totalling 160 mg', () => {
    const volumeMl = toMl(16, 'floz');
    const mgPer100ml = concentrationToPer100ml(10, 'floz');
    expect(volumeMl).toBeCloseTo(473.176, 3);
    expect(mgPer100ml).toBeCloseTo(33.81, 2);
    expect(totalMg(volumeMl, mgPer100ml)).toBeCloseTo(160, 6);
  });

  it('keeps a concentration per 100 mL unchanged in mL mode', () => {
    expect(concentrationToPer100ml(32, 'ml')).toBe(32);
    expect(concentrationFromPer100ml(32, 'ml')).toBe(32);
  });

  it('round-trips volumes and concentrations in fl oz', () => {
    expect(fromMl(toMl(12.5, 'floz'), 'floz')).toBeCloseTo(12.5, 10);
    expect(concentrationFromPer100ml(concentrationToPer100ml(7.3, 'floz'), 'floz')).toBeCloseTo(7.3, 10);
  });

  it('round-trips volumes and concentrations in mL', () => {
    expect(fromMl(toMl(330, 'ml'), 'ml')).toBe(330);
    expect(concentrationFromPer100ml(concentrationToPer100ml(45, 'ml'), 'ml')).toBe(45);
  });
});
