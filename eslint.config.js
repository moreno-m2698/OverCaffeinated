const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

// Boundary rules from the spec's "Boundary rules" section. Each file set gets
// all of its options for a rule in ONE config object, because in flat config a
// later object that sets the same rule for the same file replaces the earlier
// options (PD9).

// Relative imports that climb out of the current folder into a blocked folder,
// such as ../data/x or ../../components/y. Paths that climb out and back in
// (../x/../data) aren't caught (accepted gap, PD9).
const relativeInto = (folders) => `^(\\.\\./)+(${folders.join('|')})(/|$)`;

const platformMessage =
  'Only src/platform/ may use Platform (react-native) or check the platform. Use a platform adapter instead (constitution Principle IV).';

const platformRestrictedImport = {
  name: 'react-native',
  importNames: ['Platform'],
  message: platformMessage,
};

const platformRestrictedSyntax = {
  selector: "MemberExpression[object.name='Platform']",
  message: platformMessage,
};

// Storage uses expo-sqlite's async API only (feature 003 rule S2, 003a A6). On the web, the
// sync API needs cross-origin isolation, which the app doesn't send.
const syncMessage =
  "Storage must use expo-sqlite's async API (feature 003 rule S2). Call the Async version of the method (for example runAsync) instead of a method whose name ends in Sync.";

const syncRestrictedSyntax = {
  selector: 'CallExpression[callee.property.name=/Sync$/]',
  message: syncMessage,
};

const syncRestrictedImport = {
  name: 'expo-sqlite',
  importNames: ['openDatabaseSync', 'deleteDatabaseSync'],
  message: syncMessage,
};

const domainPackages = [
  'react',
  'react/**',
  'react-dom',
  'react-dom/**',
  'react-native',
  'react-native/**',
  'react-native-*',
  'react-native-*/**',
  '@react-native/*',
  '@react-native/**',
  'expo',
  'expo/**',
  'expo-*',
  'expo-*/**',
  '@expo/*',
  '@expo/**',
];

const domainAppFolders = ['@/data', '@/platform', '@/components', '@/app'];

module.exports = defineConfig([
  expoConfig,
  { ignores: ['dist/*'] },

  // Domain: pure TypeScript. No UI, Expo, storage, or platform code (rule 1),
  // and no Platform checks (rule 2).
  {
    files: ['src/domain/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [...domainPackages, ...domainAppFolders.flatMap((p) => [p, `${p}/**`])],
              message:
                'Domain code must stay pure TypeScript with no React, React Native, Expo, storage, or platform imports (constitution Principle IV). Move the code out of src/domain/ or pass the value in.',
            },
            {
              regex: relativeInto(['data', 'platform', 'components', 'app']),
              message:
                'Domain code must not import from src/data/, src/platform/, src/components/, or src/app/ (constitution Principle IV). Use a relative path within src/domain/ or the @/domain alias.',
            },
          ],
          paths: [platformRestrictedImport, syncRestrictedImport],
        },
      ],
      'no-restricted-syntax': ['error', platformRestrictedSyntax, syncRestrictedSyntax],
    },
  },

  // Data: storage only. It must not depend on app screens or UI components (rule 3),
  // and no Platform checks (rule 2).
  {
    files: ['src/data/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/app', '@/app/**', '@/components', '@/components/**'],
              message:
                'Data code must not import screens (@/app) or UI components (@/components). Storage code stays independent of the UI (spec: Folder layout).',
            },
            {
              regex: relativeInto(['app', 'components']),
              message:
                'Data code must not import from src/app/ or src/components/. Storage code stays independent of the UI (spec: Folder layout).',
            },
          ],
          paths: [platformRestrictedImport, syncRestrictedImport],
        },
      ],
      'no-restricted-syntax': ['error', platformRestrictedSyntax, syncRestrictedSyntax],
    },
  },

  // Everywhere else in src/: no Platform import or Platform member access (rule 2).
  // Domain and data have their own blocks above, so they're skipped here.
  {
    files: ['src/**'],
    ignores: ['src/domain/**', 'src/data/**', 'src/platform/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [platformRestrictedImport, syncRestrictedImport],
        },
      ],
      'no-restricted-syntax': ['error', platformRestrictedSyntax, syncRestrictedSyntax],
    },
  },

  // Platform adapters may use Platform (rule 2), but storage still has to be async (S2).
  // This block sets only the sync rules, so no other option is overridden.
  {
    files: ['src/platform/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [syncRestrictedImport],
        },
      ],
      'no-restricted-syntax': ['error', syncRestrictedSyntax],
    },
  },
]);
