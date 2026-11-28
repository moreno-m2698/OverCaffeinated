// Runs once, before any test worker starts (feature 002, PD3). Daylight saving tests need a
// fixed time zone, so the tests always run in America/New_York, whatever the developer's own
// TZ is. tooling/test-time-zones.js picks other zones through OC_TEST_TZ, a project-specific
// variable, so a TZ set in someone's shell never changes the results.
module.exports = function globalSetup() {
  process.env.TZ = process.env.OC_TEST_TZ || 'America/New_York';
};
