// Runs the time-rule tests (src/domain/time) and the dashboard's and intake warnings' time-dependent tests (005, 006) once for each test time zone (feature 002, PD4).
// Each run starts Jest in a child process with OC_TEST_TZ set to the zone, and
// jest.global-setup.js turns that into TZ. This works on Windows too and needs no dependency. The sentinel test checks that the zone in effect is the one set here.
//
// Exits non-zero if any zone fails. Jest's own output goes straight to this terminal.

const { spawnSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const jestBin = require.resolve('jest/bin/jest', { paths: [root] });

// Zones chosen for DST cases (research: Test time zones and their 2026 changes). Cuba and Lebanon
// are left out because their 2026 rules were in flux.
const ZONES = [
  'America/New_York',
  'Europe/London',
  'Australia/Sydney',
  'Australia/Lord_Howe',
  'America/Santiago',
  'Asia/Tokyo',
];

// "Node" is the display name of jest-expo's Node project, which runs these pure tests under Node.js.
const JEST_PROJECT = 'Node';

const summaries = [];

for (const zone of ZONES) {
  console.log(`\n=== Time zone: ${zone} ===`);
  const result = spawnSync(
    process.execPath,
    [jestBin, 'src/domain/time', 'src/domain/dashboard.test.ts', 'src/domain/warnings.test.ts', '--selectProjects', JEST_PROJECT],
    {
      cwd: root,
      env: { ...process.env, OC_TEST_TZ: zone },
      stdio: 'inherit',
    }
  );

  const passed = result.status === 0;
  const reason = result.error
    ? ` (${result.error.message})`
    : result.signal
      ? ` (killed by ${result.signal})`
      : '';
  summaries.push({ zone, passed, line: `${passed ? 'PASS' : 'FAIL'}  ${zone}${reason}` });
}

console.log('\n=== Time-zone summary ===');
for (const { line } of summaries) {
  console.log(line);
}

if (summaries.some((s) => !s.passed)) {
  process.exitCode = 1;
}
