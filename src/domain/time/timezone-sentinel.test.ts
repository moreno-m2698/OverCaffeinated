// Checks that the tests run in the time zone they expect (feature 002, PD3). Under plain
// `pnpm test` that's America/New_York. tooling/test-time-zones.js sets EXPECTED_TZ to the zone it
// runs, so the same check covers every zone. If the zone is wrong, the zone-specific tests would
// quietly test the wrong thing, so this test fails loudly instead.
describe('time-zone sentinel (PD3)', () => {
  it('runs in the expected time zone', () => {
    const expected = process.env.EXPECTED_TZ ?? 'America/New_York';
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(expected);
  });
});
