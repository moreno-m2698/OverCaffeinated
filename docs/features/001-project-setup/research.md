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
