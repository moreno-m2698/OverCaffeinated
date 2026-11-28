# OverCaffeinated Constitution

The principles that govern every spec, plan, decision, and line of code in this project. They hold no matter which feature is being built. Specific tools, phases, and numbers live in the other docs; this file says what those docs must respect.

**Version:** 1.0.0 · **Status:** Draft, not yet ratified

## Purpose

OverCaffeinated is a mobile and web app that helps people track their caffeine intake through the day and see how much caffeine is still in their system. It's built for personal use and is also publicly available: a hosted web app plus a public GitHub repository anyone can build from.

## Core principles

### I. Local-first and private
- All data stays on the user's device. There's no server, no sign-in, and no sync.
- The app collects no data: no analytics, tracking, or crash-reporting software development kits (SDKs).
- Reversing either rule requires a recorded decision and revised privacy wording (Principle III).

### II. A user's data must survive anything
- Nothing the user or the app does may silently lose data: updating, reinstalling, switching phones, or clearing the browser.
- The web app's reliability (storage, offline use, updates) is never treated as second-class to the native app's.
- Users can always get their data out (a JavaScript Object Notation (JSON) backup they can restore, and a spreadsheet export).
- Every database change has a migration with a test that starts from an empty database and from every older version.
- The data model stays sync-ready (random identifiers, `updatedAt` timestamps, soft deletes), so a future sync never requires migrating existing data.
- Before any change, ask: "can this lose someone's data?"

### III. Evidence-based and honest
- **Every health-related number is cited:** caffeine half-life, absorption timing, sleep-disruption levels, daily limits, and the caffeine content of each preset. The source (with a link and the date it was accessed) is recorded in the docs, and preset sources also appear in code. Peer-reviewed research and official health bodies come before blogs and manufacturer marketing.
- **Research docs show their sources:** every research document ends with a footer that cites where its information was found, with a link and the date each source was accessed.
- **Estimates, not medical advice:** the app and the README say so, and explain the model's simplifications.
- **Claims never go beyond the truth:** privacy, health, and feature wording is no stronger than what the app actually does.
- **Instructions are tested:** every documented way to install or build the app is followed by hand before the release that documents it.

### IV. One source of truth for logic
- Calculations and app logic exist once, in pure TypeScript with no user interface (UI) or database code. Every chart, warning, notification, and widget uses the same functions.
- Platform-specific features sit behind small adapters. Screens and domain code never check which platform they're running on.
- Native surfaces, such as the iPhone widget, only display values the TypeScript code has already calculated.

### V. Every feature degrades gracefully
- Each feature's spec states how the feature behaves on every platform: iPhone native build, iPhone Expo Go, web, and Android if it's ever added.
- Where a platform can't support a feature, its adapter does nothing or provides a fallback, and the UI hides settings that would have no effect. A feature is never broken on one platform because it works on another.

### VI. Rules first, then code, then tests
- Time handling and the caffeine model follow a written specification. A rule changes in the spec first, then in the code.
- Every rule has an automated test, and every spec lists its acceptance criteria.
- `main` always works: every change passes linting, type-checking, tests, `expo-doctor`, and the web build in continuous integration (CI) before it merges.

### VII. Simple, standard, and free
- **Simplicity over ceremony:** code should be easy to learn and to read. Structure is added only when the app needs it.
- **Standard over custom:** "how should we set this up?" defaults to Expo's documented way.
- **$0:** no paid services or recurring costs. Adding one requires a recorded decision.
- Choices are justified by learning, simplicity, reliability, cost, and user data safety. Portfolio appeal is not a design factor.

### VIII. Ready for the public from day one
- Accessibility (screen-reader labels, adjustable text sizes, sufficient color contrast) and light and dark themes are built in from the start, not added at the end.
- The project uses the Massachusetts Institute of Technology (MIT) License. Icons, fonts, and other assets are used only if their licenses allow redistribution, and their sources are noted.
- No secrets, signing keys, or passwords are committed.

## Documentation standards
- **Spell out acronyms:** in each document, the first mention of an acronym is the full phrase followed by the acronym in parentheses, for example "progressive web app (PWA)". Units, product names (iOS, SQLite), and code are exempt.
- **Each feature has one folder:** every feature lives in its own folder in `docs/features/`, named with a three-digit numeric identifier (ID) followed by a slug, for example `docs/features/001-caffeine-model/`. All of the feature's documentation (its spec, plan, research, and decisions) lives in that folder. IDs are assigned in order and never reused, so the ID shows which feature's docs are newer.
- **Every feature has a spec for the whole feature:** a feature's `spec.md` describes the whole feature, even if it's split later. The feature's `plan.md` decides whether the feature fits in one focused PR. If it doesn't, the plan splits the feature into subfeatures, and records what each one covers, the order they're built in, and the contracts between them.
- **Split features use lettered subfolders:** each subfeature gets a folder inside the feature's folder, named with a lowercase letter followed by a slug, for example `docs/features/001-caffeine-logging/a-preset-picker/`. Each subfeature follows the same structure as a feature, with its own spec, plan, research, and decisions, and stays within the feature's spec and plan. Letters follow the build order. Subfeatures aren't split again.
- **Decisions live where they're made:** each decision is recorded in the Decisions section of the spec for the feature that made it. Later docs that build on a decision link back to that spec.
- **Earlier docs are the baseline:** every new spec, plan, or design doc is checked against the docs that came before it and stays consistent with them, unless it explicitly overrides them.
- **Older docs are never rewritten:** this applies to specs, plans, and design docs. When a newer doc contradicts an older one, the newer doc takes effect. It states what it contradicts and links to the older doc. The older doc's content stays as it was. The only addition allowed is a one-line pointer at the affected section, for example `> Superseded in part by docs/features/004-history-chart/spec.md`.
- **Corrections are allowed:** typos, broken links, and wrong citations in any doc can be fixed in place, as long as the fix doesn't change a decision.
- **User-facing docs stay current:** the README and other docs that describe how the app works today are updated in place whenever the app changes, so they never claim more than it does (Principle III).

## Development workflow
- **Nothing goes straight to `main`:** every change, including documentation, reaches `main` through a pull request (PR).
- **Branches are named for the work:** a type prefix, then a short slug that describes the feature or task being built, for example `fix/midnight-rollover`. The prefixes are `feature/`, `fix/`, `docs/`, and `chore/` (tooling and dependency updates).
- **Feature branches match their folder:** a feature's branch uses the same ID and slug as its folder in `docs/features/`, for example `feature/001-caffeine-model` for `docs/features/001-caffeine-model/`. A subfeature's branch joins the feature's ID and the subfeature's letter, for example `feature/001a-preset-picker` for `docs/features/001-caffeine-logging/a-preset-picker/`. If there's a reason a branch can't match, the reason is recorded in that feature's docs. Only feature branches carry an ID; `fix/`, `docs/`, and `chore/` branches use a slug alone.
- **Subfeatures merge into their feature's branch:** a split feature has its own branch, named for its folder, for example `feature/001-caffeine-logging`. Each subfeature's branch starts from it and is merged back into it once the subfeature's checks pass. The feature's spec and plan are committed on the feature's branch. Only the feature's branch reaches `main`, through a single PR.
- **Users verify features before `main`:** a feature's PR merges into `main` only after the user has tried the feature and approved it.
- **PRs are focused:** each PR covers one feature or task. Unrelated changes go in a PR of their own.
- **Checks pass before merging:** a PR merges only when every test and lint check passes, including everything Principle VI requires.
- **PRs are squash-merged:** each PR lands on `main` as a single commit.
- **AI use is disclosed:** every PR says which artificial intelligence (AI) tools were used and what they were used for, for example "Claude Code wrote the adapter and its tests; I reviewed and edited them."

## Governance
- **Precedence:** this constitution, then specs and plans, then `CLAUDE.md`. When they conflict, the higher one wins. Between two specs or plans, the newer one wins, as Documentation standards describe.
- **Principles, not details:** this file states principles only. Details live in specs and plans, so they never need to repeat each other.
- **Compliance:** every spec and plan includes a check against these principles. A deliberate exception is recorded as a decision in that spec, explaining why.
- **Amendments:** while this file is a draft, it's edited directly and stays at version 1.0.0. Once it's ratified, changing it requires a dated entry in the amendment log below and a version bump. Older docs the change contradicts get a pointer, as Documentation standards describe.
  - **Major:** a principle is removed or redefined.
  - **Minor:** a principle is added or materially expanded.
  - **Patch:** wording and clarifications.

## Amendment log
The log starts when the constitution is ratified.

| Version | Date | Change |
|---|---|---|
