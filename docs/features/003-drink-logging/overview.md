# 003 Drink logging: overview

**Branch:** `feature/003-drink-logging` · **Builds on:** [001 project setup](../001-project-setup/spec.md), [002 caffeine model](../002-caffeine-model/spec.md)

## Original request

From the user's request on 2026-11-27:

> Users will be able to input their own drinks or select from a list of presets … Users will also be able to add to the preset list their own drinks for items that they drink often.

During clarification, the user chose to let custom drinks be entered either as total mg or as volume × caffeine concentration.

## Why it's split

Logging drinks needs three things: on-device storage that meets the constitution's data-safety rules (Principle II), a cited preset catalog plus the user's own presets (Principle III), and the screens for logging and editing drinks. Together they are too big for one focused pull request (PR). Each part can be reviewed and tested on its own.

## Subfeatures, in build order

| Order | Folder | Branch | What it delivers | Depends on |
|---|---|---|---|---|
| a | [`a-drink-storage/`](a-drink-storage/spec.md) | `feature/003a-drink-storage` | The on-device database, the migration runner and its tests, and the drink log's data layer | 001 |
| b | [`b-preset-catalog/`](b-preset-catalog/spec.md) | `feature/003b-preset-catalog` | The built-in presets with citations, the user's own presets (stored with the first schema migration after 003a), the shared caffeine-amount input, and the "My drinks" screen | 003a |
| c | [`c-log-drink/`](c-log-drink/spec.md) | `feature/003c-log-drink` | The Today drink list, plus adding, editing, and deleting logged drinks, from a preset or a custom entry | 003a, 003b, 002 |

Each subfeature branch starts from `feature/003-drink-logging` and is merged back into it once it's accepted and its checks pass. When all three are merged, the whole feature is tested in the browser, and one PR is opened against `main`.
