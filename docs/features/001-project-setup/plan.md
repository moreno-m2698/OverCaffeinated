# 001 Project setup: plan

**Status:** Approved by the user (2026-11-27) · **Spec:** [spec.md](spec.md) (approved 2026-11-27) · **Research:** [research.md](research.md), see [Planning research](research.md#planning-research)

## Approach

1. One coder scaffolds the project and installs all tooling (T1). That task owns every shared configuration file, so later tasks never edit them.
2. The orchestrator writes the theme contract.
3. Three coders work in parallel on separate files:
   - T2: lint boundary rules
   - T3: theme, contrast check, and placeholder screen
   - T4: continuous integration (CI), README, and license
4. The orchestrator wires everything together, runs every check, tests in the browser, and opens the pull request (PR).

```
T1 scaffold ──► contract (orchestrator) ──┬─► T2 lint boundaries ─┐
                                          ├─► T3 theme + screen ──┼─► integrate + browser test ─► PR
                                          └─► T4 CI, README, LICENSE ┘
```

## Plan decisions

These choices refine the spec without changing what it requires. Each is based on the [planning research](research.md#planning-research).

- **PD1. pnpm 12, isolated layout.** `packageManager` is pinned to `pnpm@12.23.0`. Expo software development kit (SDK) 58 supports pnpm's default isolated layout, so no `nodeLinker` setting is added.
  - If an install, `expo start --web`, the web export, or Jest fails because of how packages are laid out, T1 adds `nodeLinker: hoisted` to `pnpm-workspace.yaml` (not `.npmrc`, which pnpm 11 and later ignore for this) and records the error.
  - This replaces the spec's mention of `.npmrc` in [D4](spec.md#decisions), which predates pnpm 11's change.
- **PD2. Node.js 24.** `.nvmrc` holds `24`, a Maintenance long-term support (LTS) line supported until 2028-04-30.
  - Expo SDK 58 needs 22.13 or newer, and React Native Testing Library needs `^22.13.0 || >=24`.
  - Node.js 26 is the Active LTS line, but its compatibility with SDK 58 wasn't confirmed. Moving to 26 later is a `chore/` change.
  - Spec [D7](spec.md#decisions) says "the current Node.js LTS version", and 24 is a current LTS line.
- **PD3. Create with `--no-agents-md` and telemetry off.** Scaffolding runs as `EXPO_NO_TELEMETRY=1 pnpm create expo-app@latest <scratch dir> --template default --no-agents-md --no-install`, in a scratch folder. The files are then copied into the repository, so `CLAUDE.md`, `docs/`, and `.claude/agents/` are never touched.
  - With the flag, no `AGENTS.md` or `.claude/settings.json` is created, which satisfies spec [D6](spec.md#decisions). That settings file would only turn on Expo's Claude Code plugin (`expo@claude-plugins-official`). It can be added later in its own change if wanted.
  - CI also sets `EXPO_NO_TELEMETRY=1`. The README tells contributors that Expo's command-line tools send anonymous usage data unless they set it. That's about developer tools, not the app (Principles I and III).
- **PD4. `web.output: "single"`.** The template's `server` output needs a server, which the app doesn't have (Principle I). `single` builds one `index.html` and needs no hydration step, so the theme can't briefly flash the wrong color.
  - The spec leaves the final choice to the hosting feature. `single` is the interim value, and the hosting feature can change it.
- **PD5. Keep the template's `typedRoutes` and `reactCompiler` experiments.** They are Expo's defaults for new projects (standard over custom). If either breaks a check, T1 turns it off and records why.
- **PD6. Lean dependencies.** T1 removes template packages nothing uses:
  - `@expo/ui`, `expo-glass-effect`, `expo-symbols`, `expo-web-browser`, `expo-image`, `expo-device`
  - `react-native-reanimated` and `react-native-worklets` (optional peers of Expo Router)
  - `react-native-gesture-handler`
  - any others `expo-doctor` or the checks show are unused

  A package stays if removing it breaks `expo-doctor`, the web build, or Expo Router, and T1 reports which and why. Required packages stay: `expo-router` and its required peers, `expo-status-bar`, `expo-splash-screen`, `expo-system-ui`, `expo-constants`, `expo-linking`, `react-native-screens`, `react-native-safe-area-context`, `react-native-web`, and `react-dom`.
- **PD7. Jest preset `jest-expo/universal`.** The `jest-expo` README recommends it, and it runs tests for iOS, Android, web, and Node.js. That catches a broken native adapter even though the app is built web-first (Principle V).
  - If it fails on the template's packages, T1 falls back to `jest-expo/web` plus `jest-expo/ios`, run as Jest `projects`, and records why.
  - `@/` gets a `moduleNameMapper` entry only if it doesn't resolve on its own.
- **PD8. `expo-doctor` as a pinned dev dependency.** `pnpm run doctor` runs the pinned version, so CI doesn't download whatever is newest. T1 confirms by hand that a failed check exits with a non-zero code. If it doesn't, the `doctor` script wraps it so that it does.
- **PD9. Lint rules with core `no-restricted-imports` and `no-restricted-syntax`.** One config object holds all of a folder's options, because a later flat-config object replaces earlier options for the same file.
  - The domain rule also blocks `react-dom`, `react-native-*`, and `@react-native/*` packages. That matches the spec's "No React, React Native, Expo … imports".
  - Relative imports that climb into a blocked folder are caught with a regular expression. A path that climbs out and back in (`../x/../data`) isn't caught. That's an accepted gap, since review would catch it.
- **PD10. Lint-rule test uses ESLint's Node.js application programming interface (API).** A test calls `new ESLint({ cwd })` and `lintText(code, { filePath })` with made-up paths such as `src/domain/x.ts`, and asserts on rule identifiers (IDs).
  - It runs in Jest with the Node.js environment.
  - If ESLint's configuration loading fails inside Jest, the test moves to Node's built-in test runner (`node --test`), and the orchestrator adds that run to the `test` script. That would change the spec's [scripts table](spec.md#scripts-contract) wording from "jest once" to "Jest once, then the lint-rule tests", and the PR would say so.
- **PD11. Contrast check in `src/domain/`.** A pure TypeScript `contrastRatio` function, with its test, gives `src/domain/` its first real unit test (spec acceptance criterion 6). It uses the sRGB threshold 0.04045, from the World Wide Web Consortium's (W3C) erratum.
- **PD12. Template helpers move into the spec's layout.** The template's `src/constants/` and `src/hooks/` folders aren't in the spec's [folder layout](spec.md#folder-layout-contract). Color hooks move to `src/theme/`. Example components, `src/global.css`, `scripts/reset-project.js`, and the template's `.vscode/` and `_vscode/` folders are removed.

## Contract written by the orchestrator (step 7)

After T1 is accepted and before T2–T4 start, the orchestrator writes `src/theme/types.ts`:

```ts
export type ColorSchemeName = 'light' | 'dark';
export interface ThemeColors {
  background: string; // screen background
  surface: string;    // cards and inputs
  text: string;       // body text, 4.5:1 or better on background and surface
  textMuted: string;  // secondary text, 4.5:1 or better on background and surface
  accent: string;     // links and primary buttons, 4.5:1 or better on background
  warning: string;    // warning text and icons, 4.5:1 or better on background and surface
  border: string;     // input and card borders, 3:1 or better on background
}
export interface Theme { scheme: ColorSchemeName; colors: ThemeColors; spacing: (steps: number) => number }
```

The folder layout, boundary rules, and scripts table in the spec are the other contracts.

## Tasks

### T1. Scaffold the project and its tooling

- **Goal:** a working Expo SDK 58 project in the repository root, with pnpm, every package and script from the spec, and a minimal placeholder screen. Every check passes locally.
- **Owns:**
  - `package.json`, `pnpm-lock.yaml`, and `pnpm-workspace.yaml` (only if PD1's fallback is needed)
  - `app.json`, `tsconfig.json`, `expo-env.d.ts`, `.nvmrc`, `.gitignore`
  - Jest configuration (in `package.json`, or `jest.config.js`)
  - `assets/`
  - a temporary `src/app/_layout.tsx` and `src/app/index.tsx`, which pass to T3 once T1 is accepted
- **Steps:**
  1. Scaffold in a scratch folder (PD3).
  2. Copy the files in without overwriting `CLAUDE.md`, `docs/`, or `.claude/`. Merge the template's `gitignore` into the existing `.gitignore`, keeping its two entries.
  3. Set the app name to "OverCaffeinated" and the slug to `overcaffeinated` in `app.json`. Set `web.output` to `single` (PD4).
  4. Pin pnpm (PD1) and Node.js (PD2).
  5. Remove unused packages (PD6) and the template's example code (PD12).
  6. Add Jest 30, `jest-expo` (PD7), `@testing-library/react-native` 14 (with `react-test-renderer` removed if present), ESLint with `eslint-config-expo`, and `expo-doctor` (PD8). Use `pnpm expo install` wherever Expo documents it, so versions match SDK 58.
  7. Add the scripts from the spec's [scripts table](spec.md#scripts-contract).
  8. Record the versions actually installed: Expo, React Native, React, `react-native-web`, Jest, `jest-expo`, React Native Testing Library, ESLint, and `expo-doctor`.
- **Uses:** the spec's folder layout and scripts table.
- **Done when:**
  - `pnpm install --frozen-lockfile`, `pnpm run lint`, `pnpm run typecheck`, `pnpm test` (one trivial passing test is fine), `pnpm run doctor`, and `pnpm run build:web` all pass.
  - `pnpm run web` serves the placeholder screen.
  - No `package-lock.json`, `yarn.lock`, `bun.lock`, `AGENTS.md`, or `.claude/settings.json` exists, and `CLAUDE.md`, `docs/`, and `.claude/agents/` are unchanged.
  - The report lists the installed versions, every package removed or kept against PD6, the result of the `expo-doctor` exit-code check (PD8), and whether any fallback was used (PD1, PD5, PD7).
- **Depends on:** nothing.

### T2. Lint boundary rules and their test

- **Goal:** the three [boundary rules](spec.md#boundary-rules), enforced by `pnpm run lint`, with a test that proves each rule catches violations and allows valid code.
- **Owns:** `eslint.config.js`, plus `tooling/` (the lint-rule test and any helpers).
- **Uses:** the spec's folder layout and boundary rules, PD9, and PD10.
- **Done when:**
  - `pnpm run lint` passes on the project.
  - The test shows:
    - In `src/domain/`, imports of `react`, `react-native`, `react-native-web`, `expo`, `expo-router`, `@expo/vector-icons`, `@/data/x`, `@/platform`, `@/components/Button`, `@/app/index`, `../data/x`, and `../../components/y` are each reported. Imports of `./model` and `@/domain/time` are not.
    - Importing `Platform` from `react-native` in `src/components/x.tsx` is reported, and so are `Platform.OS` and `Platform.select(...)`. All three are allowed in `src/platform/x.ts`.
    - In `src/data/x.ts`, `@/app/...` and `@/components/...` are reported, and `@/domain/...` is allowed.
  - The test asserts specific rule IDs, so a file that's accidentally ignored can't pass.
  - `pnpm test` runs the lint-rule test. If PD10's fallback is needed, the coder stops and reports the change the `test` script needs, rather than editing `package.json`.
- **Depends on:** T1.

### T3. Theme, contrast check, and placeholder screen

- **Goal:**
  - light and dark theme tokens and a `useTheme()` hook that follows the system color scheme
  - a pure `contrastRatio` function with tests
  - the final placeholder screen, with a rendering test
- **Owns:**
  - `src/theme/`, except `types.ts`
  - `src/domain/color/`
  - `src/app/` (taking over T1's temporary files)
  - `src/components/` (only if a shared component is needed)
- **Uses:** `src/theme/types.ts`, the spec's folder layout, and [Behavior](spec.md#behavior) items 2 and 3.
- **Done when:**
  - `contrastRatio` returns 21 for black on white and 1 for identical colors, and matches 3 reference pairs from the W3C formula within 0.01.
  - A test checks every pair listed in the theme contract's comments, for both themes, against its threshold.
  - The screen shows "OverCaffeinated" and "Caffeine estimates only. Not medical advice." in theme colors. The title is marked as a header for screen readers. Nothing sets `allowFontScaling={false}` or a `maxFontSizeMultiplier`.
  - The rendering test finds both lines of text and the header role.
  - `pnpm run lint`, `pnpm run typecheck`, and `pnpm test` pass.
- **Depends on:** T1 and the theme contract.

### T4. CI workflow, README, and license

- **Goal:** GitHub Actions running every check on PRs and pushes to `main`, an honest README, and the MIT `LICENSE`.
- **Owns:** `.github/`, `README.md`, and `LICENSE`.
- **Uses:**
  - the spec's scripts table, [D5](spec.md#decisions), [D8](spec.md#decisions), and acceptance criteria 1, 4, and 9
  - PD2 and PD3
- **Done when:**
  - `.github/workflows/ci.yml`:
    - runs on `pull_request` and on `push` to `main`, with `permissions: contents: read`
    - sets `concurrency` to cancel older runs on the same PR
    - sets `EXPO_NO_TELEMETRY: 1`
    - runs these steps, in order:
      1. `actions/checkout@v7`
      2. `pnpm/action-setup@v6` (no version input, so it reads `packageManager`)
      3. `actions/setup-node@v7` with `node-version-file: .nvmrc` and `cache: pnpm`
      4. `pnpm install --frozen-lockfile`
      5. `pnpm run lint`
      6. `pnpm run typecheck`
      7. `pnpm test`
      8. `pnpm run doctor`
      9. `pnpm run build:web`
  - `LICENSE` is the opensource.org MIT text, with `Copyright (c) 2026 The OverCaffeinated contributors`.
  - The README covers:
    - what the app is
    - that it's in development
    - that its caffeine numbers are estimates and not medical advice
    - that data stays on the device (stated only as a plan, since no data exists yet)
    - how to install Node.js 24 and pnpm (following pnpm's installation page)
    - `pnpm install` and `pnpm run web`
    - the checks contributors run
    - the `EXPO_NO_TELEMETRY` note
    - the license

    It claims nothing the app doesn't do yet.
  - The workflow file is valid YAML Ain't Markup Language (YAML) (checked with a parser).
- **Depends on:** T1 (for the final script names and the `.nvmrc` value).

## Integration and testing (orchestrator)

1. Review each task against its done criteria, its owned files, the spec, and the constitution, then commit each accepted task separately.
2. On the integrated branch, run `pnpm install --frozen-lockfile`, `pnpm run lint`, `pnpm run typecheck`, `pnpm test`, `pnpm run doctor`, and `pnpm run build:web`.
3. Follow the README from a fresh clone in a scratch folder (spec acceptance criterion 1).
4. Browser test with `pnpm run web`:
   - the screen renders
   - it switches between light and dark when the operating system or browser color scheme changes
   - text stays readable at 200% browser zoom
   - the screen-reader role and labels are present in the accessibility tree
5. Push the branch and open the PR. The CI run on the PR must pass (spec acceptance criterion 4).
6. The PR description links the spec and plan, summarizes the changes, lists every check and browser test with its result, and discloses AI use.

## Risks

| Risk | What happens |
|---|---|
| The template on `main` uses prerelease React Native and `react-native-web` versions | T1 records what `pnpm create expo-app@latest` installs. If those are prereleases, T1 aligns them to SDK 58's versions with `pnpm expo install --fix` and records the result. |
| pnpm's isolated layout breaks Metro, Jest, or a package | The PD1 fallback, recorded in the PR |
| `jest-expo/universal` is slow or fails on a package | The PD7 fallback |
| ESLint can't load its config inside Jest | The PD10 fallback, with the script change disclosed in the PR |
| `expo-doctor` fails in CI because of network errors | The CI step is never skipped. If network errors make it flaky, the orchestrator sets `EXPO_DOCTOR_WARN_ON_NETWORK_ERRORS=1` for that step only and records it in the PR. |

## Constitution check

| Principle | How this plan complies |
|---|---|
| I. Local-first and private | No analytics packages. Developer-tool telemetry is turned off in CI and explained honestly in the README (PD3). |
| II. Data survives | Not applicable. No data. |
| III. Evidence-based and honest | The README claims only what exists, and its instructions are followed by hand from a fresh clone. |
| IV. One source of truth | Lint rules enforce the layout, and a test proves they work (T2). |
| V. Degrades gracefully | `jest-expo/universal` runs tests for every platform (PD7). |
| VI. Rules, code, tests | Every check runs in CI on every PR. |
| VII. Simple, standard, free | Expo's template, documented tooling, and core ESLint rules, with no custom lint plugin. Free CI. |
| VIII. Ready for the public | Theme contrast is tested (T3), the MIT license is added (T4), and nothing secret is committed. |
