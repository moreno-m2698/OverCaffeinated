import {
  DEFAULT_DAILY_LIMIT_MG,
  DEFAULT_SLEEP_THRESHOLD_MG,
  EFFECT_ZONES,
  zoneFor,
} from '@/domain/caffeine/thresholds';

describe('Z2 and Z3: default thresholds', () => {
  it('Z2: the sleep threshold default is 30 mg', () => {
    expect(DEFAULT_SLEEP_THRESHOLD_MG).toBe(30);
  });

  it('Z3: the daily guideline default is 400 mg', () => {
    expect(DEFAULT_DAILY_LIMIT_MG).toBe(400);
  });
});

describe('Z4: effect zones', () => {
  it('Z4: the zones are in ascending order with the labels from the spec', () => {
    expect(EFFECT_ZONES.map((zone) => zone.id)).toEqual(['low', 'alert', 'high', 'very-high']);
    expect(EFFECT_ZONES.map((zone) => zone.label)).toEqual([
      'Low',
      'Typical alertness range',
      'High',
      'Very high: side effects more likely',
    ]);
    expect(EFFECT_ZONES.map((zone) => [zone.minMg, zone.maxMg])).toEqual([
      [0, 40],
      [40, 300],
      [300, 400],
      [400, null],
    ]);
  });

  it('Z4: the zones cover 0 to infinity with no gaps or overlaps', () => {
    expect(EFFECT_ZONES[0].minMg).toBe(0);
    for (let index = 1; index < EFFECT_ZONES.length; index++) {
      expect(EFFECT_ZONES[index].minMg).toBe(EFFECT_ZONES[index - 1].maxMg);
    }
    expect(EFFECT_ZONES[EFFECT_ZONES.length - 1].maxMg).toBeNull();
  });

  it.each([
    [0, 'low'],
    [39.9, 'low'],
    [40, 'alert'],
    [299.9, 'alert'],
    [300, 'high'],
    [399.9, 'high'],
    [400, 'very-high'],
    [5000, 'very-high'],
  ] as const)('Z4: %p mg is in the %s zone', (mg, id) => {
    expect(zoneFor(mg).id).toBe(id);
  });

  it('Z4: zoneFor returns the full zone object', () => {
    expect(zoneFor(100)).toEqual({ id: 'alert', minMg: 40, maxMg: 300, label: 'Typical alertness range' });
  });

  it.each([-1, -0.1, NaN, Infinity, -Infinity])('Z4: zoneFor throws for %p', (mg) => {
    expect(() => zoneFor(mg)).toThrow(/mg/);
  });
});
