import { LARGE_AMOUNT_MG, needsLargeAmountCheck } from '@/domain/drinks/today';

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
