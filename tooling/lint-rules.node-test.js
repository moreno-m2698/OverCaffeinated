// Proves the boundary rules in eslint.config.js (spec: Boundary rules) work.
// Each case lints a snippet under a made-up path with ESLint's Node.js API and
// asserts on rule IDs, so a file that's accidentally ignored can't pass.
//
// Runs under Node's built-in test runner (`node --test`), not Jest: ESLint
// loads its config with dynamic import(), which Jest rejects without
// --experimental-vm-modules. The name avoids Jest's *.test.js pattern.

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { ESLint } = require('eslint');

const root = path.resolve(__dirname, '..');
const eslint = new ESLint({ cwd: root });

const BOUNDARY_RULES = ['no-restricted-imports', 'no-restricted-syntax'];

async function boundaryReports(code, relativePath) {
  const filePath = path.join(root, relativePath);

  // An ignored file gets a warning with ruleId null and no real lint, so
  // assert up front that the file is linted at all.
  assert.equal(await eslint.isPathIgnored(filePath), false, `${relativePath} is ignored`);

  const [result] = await eslint.lintText(code, { filePath });
  assert.deepEqual(
    result.messages.filter((m) => m.ruleId === null),
    [],
    `${relativePath} produced a non-rule message`
  );

  return result.messages.filter((m) => BOUNDARY_RULES.includes(m.ruleId));
}

async function expectReported(code, relativePath, ruleId) {
  const reports = await boundaryReports(code, relativePath);
  const ids = reports.map((m) => m.ruleId);
  assert.ok(ids.includes(ruleId), `expected ${ruleId} in ${relativePath}, got [${ids}]`);
  for (const report of reports) {
    assert.equal(report.severity, 2, `${report.ruleId} should be an error`);
  }
}

async function expectAllowed(code, relativePath) {
  const reports = await boundaryReports(code, relativePath);
  assert.deepEqual(
    reports.map((m) => `${m.ruleId}: ${m.message}`),
    [],
    `${relativePath} should be allowed`
  );
}

describe('domain boundary (src/domain/**)', () => {
  const file = 'src/domain/x.ts';

  const forbidden = [
    "import React from 'react';",
    "import { View } from 'react-native';",
    "import 'react-native-web';",
    "import { Stack } from 'expo-router';",
    "import Constants from 'expo-constants';",
    "import 'expo';",
    "import { Ionicons } from '@expo/vector-icons';",
    "import { x } from '@/data/x';",
    "import { y } from '@/platform';",
    "import { B } from '@/components/Button';",
    "import I from '@/app/index';",
    "import { x } from '../data/x';",
    "import { y } from '../../components/y';",
    "import 'react-dom';",
  ];
  for (const line of forbidden) {
    test(`reports ${line}`, async () => {
      await expectReported(`${line}\nexport const v = 1;\n`, file, 'no-restricted-imports');
    });
  }

  for (const line of ["import { a } from './model';", "import { t } from '@/domain/time';"]) {
    test(`allows ${line}`, async () => {
      await expectAllowed(`${line}\nexport const v = 1;\n`, file);
    });
  }

  test('reports Platform.OS in domain code', async () => {
    await expectReported('export const v = Platform.OS;\n', file, 'no-restricted-syntax');
  });

  test('reports the Platform import from react-native in domain code', async () => {
    await expectReported(
      "import { Platform } from 'react-native';\nexport const v = 1;\n",
      file,
      'no-restricted-imports'
    );
  });
});

describe('platform boundary outside src/platform/**', () => {
  test('reports the Platform import in components', async () => {
    await expectReported(
      "import { Platform } from 'react-native';\nexport const v = Platform;\n",
      'src/components/x.tsx',
      'no-restricted-imports'
    );
  });

  test('reports Platform.OS in components', async () => {
    await expectReported(
      "import { Platform } from 'react-native';\nexport const v = Platform.OS;\n",
      'src/components/x.tsx',
      'no-restricted-syntax'
    );
  });

  test('reports Platform.select(...) in components', async () => {
    await expectReported(
      "import { Platform } from 'react-native';\nexport const v = Platform.select({});\n",
      'src/components/x.tsx',
      'no-restricted-syntax'
    );
  });

  test('allows other react-native imports in components', async () => {
    await expectAllowed(
      "import { View } from 'react-native';\nexport const v = View;\n",
      'src/components/x.tsx'
    );
  });

  test('reports Platform.OS in app routes', async () => {
    await expectReported('export const v = Platform.OS;\n', 'src/app/x.tsx', 'no-restricted-syntax');
  });

  test('reports the Platform import in data', async () => {
    await expectReported(
      "import { Platform } from 'react-native';\nexport const v = Platform;\n",
      'src/data/x.ts',
      'no-restricted-imports'
    );
  });
});

describe('platform adapters (src/platform/**)', () => {
  const file = 'src/platform/x.ts';

  test('allow the Platform import', async () => {
    await expectAllowed("import { Platform } from 'react-native';\nexport const v = 1;\n", file);
  });

  test('allow Platform.OS', async () => {
    await expectAllowed(
      "import { Platform } from 'react-native';\nexport const v = Platform.OS;\n",
      file
    );
  });

  test('allow Platform.select(...)', async () => {
    await expectAllowed(
      "import { Platform } from 'react-native';\nexport const v = Platform.select({});\n",
      file
    );
  });
});

describe('data boundary (src/data/**)', () => {
  const file = 'src/data/x.ts';

  const forbidden = [
    "import { x } from '@/app/x';",
    "import { B } from '@/components/Button';",
    "import { x } from '../app/x';",
  ];
  for (const line of forbidden) {
    test(`reports ${line}`, async () => {
      await expectReported(`${line}\nexport const v = x;\n`, file, 'no-restricted-imports');
    });
  }

  test('allows @/domain imports', async () => {
    await expectAllowed("import { x } from '@/domain/x';\nexport const v = x;\n", file);
  });
});

describe('async-only storage (feature 003 rule S2, 003a A6)', () => {
  const syncCall = "export async function run(db) {\n  db.runSync('x');\n}\n";
  const syncImport = "import { openDatabaseSync } from 'expo-sqlite';\nexport const v = 1;\n";
  const deleteImport = "import { deleteDatabaseSync } from 'expo-sqlite';\nexport const v = 1;\n";
  const asyncCall = "export async function run(db) {\n  await db.runAsync('x');\n}\n";
  const asyncImport = "import { openDatabaseAsync } from 'expo-sqlite';\nexport const v = 1;\n";

  for (const file of ['src/data/x.ts', 'src/components/x.tsx', 'src/domain/x.ts', 'src/platform/x.ts']) {
    test(`reports db.runSync(...) in ${file}`, async () => {
      await expectReported(syncCall, file, 'no-restricted-syntax');
    });

    test(`reports openDatabaseSync import in ${file}`, async () => {
      await expectReported(syncImport, file, 'no-restricted-imports');
    });

    test(`reports deleteDatabaseSync import in ${file}`, async () => {
      await expectReported(deleteImport, file, 'no-restricted-imports');
    });

    test(`allows await db.runAsync(...) in ${file}`, async () => {
      await expectAllowed(asyncCall, file);
    });

    // Domain code can't import expo at all (rule 1), so only the other folders can allow it.
    if (!file.startsWith('src/domain/')) {
      test(`allows openDatabaseAsync import in ${file}`, async () => {
        await expectAllowed(asyncImport, file);
      });
    }
  }

  test('keeps the Platform rule alongside the sync rule in data', async () => {
    await expectReported(
      "import { Platform } from 'react-native';\nexport const v = Platform.OS;\n",
      'src/data/x.ts',
      'no-restricted-syntax'
    );
    await expectReported(syncCall, 'src/data/x.ts', 'no-restricted-syntax');
  });
});
