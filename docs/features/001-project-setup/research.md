# 001 Project setup: research

Research for [spec.md](spec.md). Gathered on 2026-11-27 by a `researcher` subagent and reviewed by the orchestrator. The commands below are quoted as Expo's docs give them, with `npx`. This project uses pnpm ([spec D4](spec.md#decisions)), so `npx` becomes `pnpm dlx` or `pnpm exec`. Items marked **unverified** were not confirmed on an official page and must be checked during planning.

## Expo software development kit (SDK) and template

- The latest stable Expo SDK is 58.0.0, with React Native 0.88 and React 19.3.0 (Expo versions page). The changelog dates SDK 58 to October 15, 2026.
- The default template's `package.json` on the `main` branch of the Expo repository lists `react-native: 0.89.0-rc.3`. That's a prerelease, so the project pins whatever `npx create-expo-app@latest` actually generates and checks it against the SDK 58 table.
- New projects are created with `npx create-expo-app@latest`. The `default` template is "designed to build multi-screen apps" and includes Expo Router and TypeScript. Other templates are `blank-typescript` (no navigation), `tabs`, and `bare-minimum`.
- New projects may also include an `AGENTS.md` file, and a `.claude/settings.json` file when Claude Code is installed (Expo "Create a project" page).
- The default template includes example screens and several packages the app may not need, such as `expo-glass-effect`, `@expo/ui`, `expo-symbols`, `expo-web-browser`, and `expo-image`, plus a `reset-project` script. Whether `react-native-reanimated` is required by Expo Router is **unverified**.

## Web

- Development server: `npx expo start --web`. Production export: `npx expo export --platform web`, written to `dist/` by default.
- Expo bundles for web with Metro. Webpack support was deprecated in SDK 50.
- `web.output` accepts `single` (the default; a single-page app with one `index.html`), `static`, or `server`. The Expo Application Services (EAS) Hosting deploy guide asks for `static` or `server`, so the output mode is decided together with hosting in a later feature.

## Tooling

- **Linting:** `npx expo lint` creates a flat `eslint.config.js` that uses `eslint-config-expo/flat`. By default it lints only `src`, `app`, and `components`. Prettier is documented as an optional add-on.
- **Type-checking:** `tsconfig.json` extends `expo/tsconfig.base` with `"strict": true`. The docs run `tsc` from the project root.
- **Testing:** `jest-expo` with Jest and `@testing-library/react-native`. In SDK 58 and later, `jest-expo` requires Jest 30. `react-test-renderer` is deprecated.
- **expo-doctor:** published on npm and run as `npx expo-doctor`. No Expo docs page describes using it in continuous integration (CI). Its exit codes and its behavior on network errors are **unverified**.
- **Continuous integration:** Expo documents EAS Workflows, not GitHub Actions. No Expo-documented GitHub Actions workflow for lint, type-check, tests, and web export was found.

## Charts (for later features)

- `react-native-svg` is supported by Expo on Android, iOS, and web. Its license is **unverified** (believed to be MIT).
- `victory-native` 41.x depends on Skia, Reanimated, and Gesture Handler, which is heavy for one line chart.

## Planning research

Gathered on 2026-11-27 by two more `researcher` subagents for [plan.md](plan.md). Items marked **unverified** are checked by hand during the build. The plan says how.

### pnpm

- From SDK 54 on, Expo supports isolated installs: "Bun and pnpm have first-class support for isolated installs", and for pnpm "this is the default installation strategy unless it's disabled". The docs warn that "some React Native libraries may cause build or resolution errors". The documented fallback is `nodeLinker: hoisted` (Expo monorepos guide).
- From pnpm 11 on, settings that shape `node_modules`, including `nodeLinker`, "can only be set in `pnpm-workspace.yaml`", and `.npmrc` is for authentication and registries only (pnpm 11 release post, pnpm settings).
- The latest pnpm release is 12.23.0, published 2026-11-22. pnpm 11 and later need Node.js 22 or newer. The `packageManager` field "names the project's package manager and its exact version", and pnpm switches to the pinned version when a different one runs.
- The project is created with `pnpm create expo-app`. Useful flags: `--template`, `--no-install`, and `--no-agents-md`.

### The SDK 58 default template

- The router root is `src/app/`, with `_layout.tsx`, `index.tsx`, and `explore.tsx`. The template also has `src/components/` (themed text and views, tabs, icons), `src/constants/`, `src/hooks/` (`use-color-scheme.ts`, `use-color-scheme.web.ts`, `use-theme.ts`), and `src/global.css`.
- `tsconfig.json` extends `expo/tsconfig.base` with `"strict": true`, and already maps `@/*` to `./src/*` and `@/assets/*` to `./assets/*`.
- `app.json` sets `"userInterfaceStyle": "automatic"`, `"web": { "output": "server" }`, the `expo-router` and `expo-splash-screen` plugins, and `"experiments": { "typedRoutes": true, "reactCompiler": true }`.
- The template's dependencies include `react-native-reanimated` and `react-native-worklets`. Expo Router lists both as **optional** peers. There are no analytics, tracking, or crash-reporting packages.
- The template on Expo's `main` branch pins `react-native` 0.89.0-rc.3 and a `react-native-web` canary build, while the SDK 58 release notes say React Native 0.88. What `pnpm create expo-app` actually installs is recorded during the build.
- The `reset-project` script moves or deletes the example code. It isn't needed.

### Files create-expo-app generates for agents

- `AGENTS.md` is generated unless `--no-agents-md` is passed. It tells agents to use `npx expo install`, `npx expo lint`, and `npx expo-doctor`, among other things.
- `.claude/settings.json` is generated when Claude Code is installed, with `{ "enabledPlugins": { "expo@claude-plugins-official": true } }`. `--no-agents-md` skips it too.

### Telemetry in developer tools

- Expo command-line interface (CLI): "you can opt out by using the `EXPO_NO_TELEMETRY=1` environment variable", which "Disables anonymous usage collection".
- `create-expo` sends a random device ID, operating system, Node.js version, and tool versions, unless `EXPO_NO_TELEMETRY` is set.
- This is developer tooling, not the app. Principle I covers the app, but README wording must not overstate (Principle III).

### Testing

- "In SDK 58 and later, `jest-expo` requires Jest 30." The Expo docs show `"preset": "jest-expo"`. The `jest-expo` README calls that preset legacy (iOS) and says "the recommended way to test your project is with `jest-expo/universal`", which runs iOS, Android, web, and Node.js. `jest-expo/web` runs only web, in JSDOM.
- Expo Router tests need `@testing-library/react-native` 14 or later. The latest release is 14.1.0, which needs Node.js `^22.13.0 || >=24`.
- `renderRouter` from `expo-router/testing-library` renders routes in tests. Test files stay outside `src/app/`.
- **Unverified:** whether `@/` resolves in Jest without a `moduleNameMapper`, and how matchers are set up in `@testing-library/react-native` 14.

### expo-doctor

- Used as `npx expo-doctor [options] [path]`. Version 1.21.5, MIT. It's configured through a `doctor` key in `package.json`. Setting `EXPO_DOCTOR_WARN_ON_NETWORK_ERRORS` turns network errors into warnings.
- **Unverified:** whether failed checks exit with a non-zero code. The source ends a failed run with `Log.exit(...)`.

### ESLint

- `eslint-config-expo` 58.0.4 bundles `eslint-plugin-import`, `@typescript-eslint` 8, and `eslint-plugin-react-hooks` 7.
- Core `no-restricted-imports` matches the import string as written, without resolving it, so relative paths need their own regular-expression pattern. It supports `group`, `regex`, `importNames`, and `message`.
- In flat config, a later config object that sets the same rule for the same file replaces the earlier options. So each set of files needs all of its options for a rule in one object.
- The ESLint Node.js application programming interface (API) (`new ESLint(...)` and `lintText(code, { filePath })`) can lint code under a made-up file path. Loading `eslint.config.js` inside Jest may need extra setup (**unverified**).

### Web output and color scheme

- `web.output: "single"` builds one `index.html` with no server, `static` pre-renders each route, and `server` renders on each request.
- `userInterfaceStyle: "automatic"` follows the system appearance, and "for web, no additional configuration is required".
- **Unverified:** that `useColorScheme` follows `prefers-color-scheme` in the browser. This is checked in the browser test.

### Continuous integration and Node.js

- Current majors: `actions/checkout` v7, `actions/setup-node` v7, and `pnpm/action-setup` v6. `pnpm/action-setup` reads `packageManager` when no version is given, and it must run before `setup-node`'s pnpm cache.
- Standard GitHub-hosted runners are free for public repositories.
- Node.js release lines on 2026-11-27: 26.x is Active long-term support (LTS), and 24.x and 22.x are Maintenance LTS. Expo SDK 58 needs Node.js 22.13 or newer.
- Corepack stopped shipping with Node.js from v25 on. pnpm's install page offers `npm install -g pnpm@latest` and a standalone script.

### License and contrast

- The canonical MIT License text is from opensource.org.
- WCAG relative luminance is `L = 0.2126 R + 0.7152 G + 0.0722 B`, with each channel linearized from sRGB. The W3C notes an erratum: the threshold is 0.04045, not 0.03928. The contrast ratio is `(L1 + 0.05) / (L2 + 0.05)`. AA requires 4.5:1 for text, 3:1 for large text, and 3:1 for non-text elements.

## Sources

All accessed 2026-11-27.

- Expo SDK versions: https://docs.expo.dev/versions/latest/
- Expo changelog: https://expo.dev/changelog
- Create a project: https://docs.expo.dev/get-started/create-a-project/
- create-expo-app templates: https://docs.expo.dev/more/create-expo/
- Default template `package.json`: https://raw.githubusercontent.com/expo/expo/main/templates/expo-template-default/package.json
- Web development: https://docs.expo.dev/workflow/web.md
- Publishing websites: https://docs.expo.dev/deploy/web.md
- Expo command-line interface (CLI): https://docs.expo.dev/more/expo-cli/
- App config (`web.output`, `web.bundler`): https://docs.expo.dev/versions/latest/config/app/
- Webpack deprecation: https://docs.expo.dev/guides/customizing-webpack/
- ESLint and Prettier: https://docs.expo.dev/guides/using-eslint.md
- TypeScript: https://docs.expo.dev/guides/typescript.md
- Unit testing: https://docs.expo.dev/develop/unit-testing.md
- expo-doctor on npm: https://npmjs.com/package/expo-doctor
- EAS Workflows web deployments: https://docs.expo.dev/tutorial/cicd/web-deployments.md
- react-native-svg: https://docs.expo.dev/versions/latest/sdk/svg.md
- victory-native package metadata: https://cdn.jsdelivr.net/npm/victory-native@41.20.2/package.json
- Expo monorepos guide (isolated installs): https://docs.expo.dev/guides/monorepos/
- Expo SDK 58 changelog: https://expo.dev/changelog/sdk-58
- Default template files: https://github.com/expo/expo/tree/main/templates/expo-template-default
- create-expo source (flags, agent files, telemetry): https://github.com/expo/expo/tree/main/packages/create-expo/src
- create-expo AGENTS.md template: https://raw.githubusercontent.com/expo/expo/main/packages/create-expo/template/agent-files/AGENTS.md
- expo-router package metadata: https://raw.githubusercontent.com/expo/expo/main/packages/expo-router/package.json
- jest-expo README: https://raw.githubusercontent.com/expo/expo/main/packages/jest-expo/README.md
- Expo Router testing: https://docs.expo.dev/router/reference/testing/
- expo-doctor README: https://raw.githubusercontent.com/expo/expo/main/packages/expo-doctor/README.md
- package.json `doctor` config: https://docs.expo.dev/versions/latest/config/package-json/
- Color themes: https://docs.expo.dev/develop/user-interface/color-themes/
- Static rendering: https://docs.expo.dev/router/reference/static-rendering/
- eslint-config-expo package metadata: https://registry.npmjs.org/eslint-config-expo/latest
- ESLint `no-restricted-imports`: https://eslint.org/docs/latest/rules/no-restricted-imports
- ESLint Node.js API: https://eslint.org/docs/latest/integrate/nodejs-api
- pnpm 11 release: https://pnpm.io/blog/releases/11.0
- pnpm settings: https://pnpm.io/settings
- pnpm `package.json` fields: https://pnpm.io/package_json
- pnpm releases: https://api.github.com/repos/pnpm/pnpm/releases/latest
- pnpm installation: https://pnpm.io/installation
- React Native Testing Library package metadata: https://registry.npmjs.org/@testing-library/react-native/latest
- pnpm/action-setup: https://github.com/pnpm/action-setup
- actions/setup-node: https://github.com/actions/setup-node
- GitHub Actions billing: https://docs.github.com/en/billing/concepts/product-billing/github-actions
- Node.js release schedule: https://raw.githubusercontent.com/nodejs/Release/main/README.md
- Node.js v25.0.0 release notes (Corepack): https://nodejs.org/en/blog/release/v25.0.0
- MIT License: https://opensource.org/license/mit
- WCAG 2.2: https://www.w3.org/TR/WCAG22/
- Relative luminance (with erratum): https://www.w3.org/WAI/GL/wiki/Relative_luminance
- Contrast ratio: https://www.w3.org/WAI/GL/wiki/Contrast_ratio
