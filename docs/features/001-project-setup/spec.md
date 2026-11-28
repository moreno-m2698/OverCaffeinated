# 001 Project setup: spec

**Status:** Approved by the user (2026-11-27) · **Branch:** `feature/001-project-setup` · **Research:** [research.md](research.md)

## Summary

Create the empty but working OverCaffeinated app: an Expo + TypeScript + React Native project that runs and builds for the web, is laid out so iOS and Android builds can follow, and is guarded by continuous integration (CI). No caffeine features are built here. Every later feature builds on this skeleton.

## Background

The user asked for a mobile app built with Expo, TypeScript, and React Native, developed for the web first but structured to support iOS or Android later. The constitution adds rules that the skeleton must enforce from day one: logic lives once in pure TypeScript (Principle IV), platform code sits behind adapters (Principles IV and V), `main` always passes lint, type-check, tests, `expo-doctor`, and the web build (Principle VI), accessibility and light and dark themes are built in (Principle VIII), and the project uses the Massachusetts Institute of Technology (MIT) License (Principle VIII).

## Scope

**In scope**

- A new project from the Expo `default` template (Expo Router + TypeScript), with the example screens and unused template packages removed.
- The folder layout below, with lint rules that enforce its boundaries.
- A single placeholder screen that renders in light and dark themes and has screen-reader labels.
- pnpm as the package manager (D4), with package scripts for linting, type-checking, testing, `expo-doctor`, and the web build.
- A GitHub Actions workflow that runs all of those checks on every pull request (PR) and on every push to `main`.
- An MIT `LICENSE` file.
- A `README.md` that describes the app honestly (in development, estimates only, not medical advice) and explains how to run it in a browser.

**Out of scope**

- Any caffeine feature, storage, or settings (features 002–006).
- Hosting the web app, offline use, and installing it as a progressive web app (PWA). These come in a later feature, which will also pick the `web.output` mode and a host that can send the headers `expo-sqlite` needs on the web (see [003a research](../003-drink-logging/a-drink-storage/research.md)).
- Running on an iPhone or Android device. The app is web-first. Native builds are verified in a later phase.

## Behavior

1. `pnpm install` followed by `pnpm run web` opens the app in a browser and shows the placeholder screen.
2. The placeholder screen shows the app name and the line "Caffeine estimates only. Not medical advice." It follows the system's light or dark setting, and both themes meet Web Content Accessibility Guidelines (WCAG) 2.2 AA contrast for text.
3. The text scales with the user's font-size setting (no fixed-size text that ignores accessibility scaling).
4. `pnpm run build:web` produces a static web export in `dist/`.
5. Every PR and every push to `main` runs CI. A failing check fails the run.

## Folder layout (contract)

Later features put code only in these places. The lint rules in [Boundary rules](#boundary-rules) enforce the layout.

```
src/
  app/          Expo Router routes. Screens stay thin: they read state and render components.
  components/   Shared user interface (UI) components.
  domain/       Pure TypeScript logic: the caffeine model, time rules, warnings.
                No React, React Native, Expo, storage, or platform imports.
  data/         Storage: database setup, migrations, repositories.
  platform/     Adapters for platform-specific features. `name.ts` is the native
                version and `name.web.ts` is the web version, both exporting the
                same interface.
  theme/        Color and spacing tokens for the light and dark themes.
```

- Tests live next to the code they test, named `*.test.ts` or `*.test.tsx`.
- Path alias: `@/` maps to `src/`, for example `import { x } from '@/domain/caffeine'`.

## Boundary rules

ESLint enforces these, so a violation fails CI:

1. Files in `src/domain/` must not import `react`, `react-native`, any `expo` or `expo-*` package, `@/data`, `@/platform`, `@/components`, or `@/app`.
2. Only files in `src/platform/` may import `Platform` from `react-native` or read `Platform.OS`. Screens and domain code never check the platform (Principle IV).
3. Files in `src/data/` must not import `@/app` or `@/components`.

## Scripts (contract)

| Script | Runs | Used by |
|---|---|---|
| `pnpm run web` | `expo start --web` | development |
| `pnpm run lint` | `expo lint` over all of `src/` | CI |
| `pnpm run typecheck` | `tsc --noEmit` | CI |
| `pnpm test` | `jest` once, no watch mode | CI |
| `pnpm run test:watch` | `jest --watch` | development |
| `pnpm run doctor` | `expo-doctor` | CI |
| `pnpm run build:web` | `expo export --platform web` | CI |

Scripts are always called as `pnpm run <script>` (except `pnpm test`), because some pnpm commands share a name with a script. For example, `pnpm doctor` runs pnpm's own built-in check, not `expo-doctor`.

## Platform behavior (Principle V)

| Platform | Behavior in this feature |
|---|---|
| Web | Runs with `pnpm run web` and builds with `pnpm run build:web`. Tested in the browser. |
| iPhone, Expo Go | Expected to run, since no native-only code is added. Not tested in this feature. |
| iPhone, native build | Not built in this feature. |
| Android | Not built. The layout doesn't block it. |

## Acceptance criteria

1. A fresh clone runs in a browser after `pnpm install` and `pnpm run web`, following only the README's steps (including how to install pnpm).
2. `pnpm run lint`, `pnpm run typecheck`, `pnpm test`, `pnpm run doctor`, and `pnpm run build:web` all pass locally.
3. `pnpm-lock.yaml` is committed. No `package-lock.json`, `yarn.lock`, or `bun.lock` exists. CI installs with `pnpm install --frozen-lockfile`.
4. The CI workflow runs the same five checks on a PR and passes.
5. A test file proves each boundary rule works: an ESLint test (or a fixture checked by the lint step) shows that importing `react-native` from `src/domain/` and reading `Platform.OS` outside `src/platform/` are both reported as errors.
6. At least one passing unit test exists in `src/domain/` and one rendering test exists for the placeholder screen. The rendering test checks the screen-reader label.
7. The placeholder screen renders correctly in light and dark mode in the browser, and its text passes WCAG AA contrast in both.
8. No example screens, assets, or packages from the template remain unless something uses them.
9. `LICENSE` contains the MIT License text with the line `Copyright (c) 2026 The OverCaffeinated contributors` (D8).
10. No secrets, signing keys, or generated local settings are committed.

## Decisions

- **D1. Seed `main` directly once.** The repository had no commits, so there was no `main` to branch from. With the user's approval, the constitution, `CLAUDE.md`, and the agent definitions were committed straight to `main` (commit `dc49781`, 2026-11-27). This is the only exception to "nothing goes straight to `main`". Every later change goes through a PR.
- **D2. Use the `default` template with Expo Router.** It is Expo's documented starting point for multi-screen apps, and its file-based routes work the same way on web, iOS, and Android (Principle VII, standard over custom). `blank-typescript` would mean adding navigation by hand later.
- **D3. Enforce the layout with lint rules.** Principle IV says logic lives once in pure TypeScript and screens never check the platform. Lint rules catch a violation before review does.
- **D4. Use pnpm.** The user chose pnpm on 2026-11-27, replacing an earlier draft that chose npm. Expo's docs list pnpm alongside npm for creating and running projects.
  - The project is created with pnpm's form of the Expo command (`pnpm create expo-app`). One-off tools that Expo's docs run with `npx` run with `pnpm dlx` or `pnpm exec` instead.
  - The pnpm version is pinned in the `packageManager` field of `package.json`. CI installs that version with the `pnpm/action-setup` GitHub Action.
  - The README explains how to install pnpm and links to pnpm's installation page.
  - The plan's research confirms whether Expo SDK 58 works with pnpm's default isolated `node_modules` layout, or needs `node-linker=hoisted` in `.npmrc`. Whichever setting Expo documents is used, and the reason is recorded in the plan.
- **D5. Run CI on GitHub Actions instead of EAS Workflows.** Expo documents EAS Workflows, which would be the standard choice. GitHub Actions is free for public repositories and needs no Expo account, while EAS Workflows' free-tier limits are unverified (Principle VII, $0). This is a deliberate exception to "standard over custom", and the reason is cost and simplicity.
- **D6. Remove generated agent files the project doesn't use.** If `create-expo-app` generates an `AGENTS.md` or `.claude/settings.json`, the orchestrator reviews them. `AGENTS.md` is removed, because `CLAUDE.md` and the constitution already govern agent work and two sources would drift. `.claude/settings.json` is committed only if the user approves its contents. The project's `.claude/agents/` files are never overwritten.
- **D7. Pin the Node.js version.** An `.nvmrc` holds the current Node.js long-term support (LTS) version, and CI reads it, so local and CI builds match.
- **D8. Copyright holder: "The OverCaffeinated contributors".** The user chose this on 2026-11-27. It covers everyone who contributes under the same MIT terms, and it keeps a personal legal name out of the public license file.

## Contracts

- The [folder layout](#folder-layout-contract) and [boundary rules](#boundary-rules).
- The [scripts](#scripts-contract) table.
- `src/theme/`: theme tokens. Each theme provides at least `background`, `surface`, `text`, `textMuted`, `accent`, `warning`, and `border`, and a `useTheme()` hook returns the active theme based on the system color scheme.

## Constitution check

| Principle | How this spec complies |
|---|---|
| I. Local-first and private | No server, sign-in, or analytics packages are added. The template is checked for telemetry packages, and any it includes are removed. |
| II. Data survives | Not applicable yet. No data is stored. |
| III. Evidence-based and honest | The README says estimates only and not medical advice, and claims nothing the app doesn't do. The README's run instructions are followed by hand (acceptance criterion 1). |
| IV. One source of truth | The folder layout and lint rules keep logic in `src/domain/` and platform checks in `src/platform/`. |
| V. Degrades gracefully | The [platform table](#platform-behavior-principle-v) states each platform's behavior. |
| VI. Rules, code, tests | CI runs lint, type-check, tests, `expo-doctor`, and the web build on every PR. |
| VII. Simple, standard, free | Expo's default template and documented tooling, pnpm (which Expo's docs support), and free GitHub Actions. D5 is the one recorded exception. |
| VIII. Ready for the public | MIT License, light and dark themes, screen-reader labels, and scalable text from the first screen. No secrets are committed. |

## Risks

- React Native tooling has historically assumed a flat `node_modules` folder. If pnpm's default layout breaks Metro or a native module, the hoisted layout is the fallback (D4).
- `expo-doctor` may fail in CI because of network errors. If that happens, the plan records how the step handles it. The check is never silently skipped.
- The template on Expo's `main` branch lists a React Native prerelease. The project pins what `create-expo-app@latest` generates for Expo software development kit (SDK) 58.
