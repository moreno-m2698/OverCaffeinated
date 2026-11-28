import {
  LARGE_AMOUNT_MG,
  needsLargeAmountCheck,
  toDoses,
  totalMgOf,
} from '@/domain/drinks/today';

describe('needsLargeAmountCheck (feature 003 S11, 003b B5)', () => {
  it('uses a threshold of 1,000 mg', () => {
    expect(LARGE_AMOUNT_MG).toBe(1000);
  });

  it('is false at 999 mg', () => {
    expect(needsLargeAmountCheck(999)).toBe(false);
  });

  it('is true at exactly 1,000 mg', () => {
    expect(needsLargeAmountCheck(1000)).toBe(true);
  });

  it('is true at 1,200 mg', () => {
    expect(needsLargeAmountCheck(1200)).toBe(true);
  });
});

describe('totalMgOf (feature 003c rule C1)', () => {
  it('is 0 for an empty list', () => {
    expect(totalMgOf([])).toBe(0);
  });

  it('adds up the caffeine of each drink', () => {
    expect(totalMgOf([{ caffeineMg: 95 }, { caffeineMg: 80 }, { caffeineMg: 15 }])).toBe(190);
  });

  it('keeps fractional mg as they are', () => {
    expect(totalMgOf([{ caffeineMg: 0.5 }, { caffeineMg: 0.25 }])).toBe(0.75);
  });

  it('ignores any other fields on the drinks', () => {
    const tea = { caffeineMg: 40, takenAt: 1, name: 'Tea' };
    expect(totalMgOf([tea])).toBe(40);
  });
});

describe('toDoses (feature 003c rule C1)', () => {
  it('turns each drink into a dose with its mg and time', () => {
    const drinks = [
      { caffeineMg: 95, takenAt: 1_000, name: 'Brewed coffee' },
      { caffeineMg: 80, takenAt: 2_000 },
    ];
    expect(toDoses(drinks)).toEqual([
      { mg: 95, takenAt: 1_000 },
      { mg: 80, takenAt: 2_000 },
    ]);
  });

  it('returns an empty list for no drinks', () => {
    expect(toDoses([])).toEqual([]);
  });
});
