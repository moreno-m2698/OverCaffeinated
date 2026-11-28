// TEMPORARY trivial test for T1. Replaced by real domain tests later.
import { placeholderValue } from '@/domain/placeholder-value';

describe('placeholder', () => {
  it('runs and resolves the @/ alias', () => {
    expect(1 + 1).toBe(placeholderValue);
  });
});
