// Runs once, before any test worker starts (feature 002, PD3). Daylight saving tests need a
// fixed time zone, so an unset TZ becomes America/New_York. A TZ that the caller already set,
// such as tooling/test-time-zones.js does for each zone, is left alone.
module.exports = function globalSetup() {
  if (!process.env.TZ) {
    process.env.TZ = 'America/New_York';
  }
};
