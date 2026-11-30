# OverCaffeinated

This file tells Claude Code how work is organized in this repository.

## Project rules

The project's rules live in [`docs/constitution.md`](docs/constitution.md). Read it before writing any spec, plan, or code. It governs every spec, plan, decision, and line of code. If another doc, a plan, or this file conflicts with it, the constitution wins. Changing it needs a version bump and an amendment-log entry, so never edit it in passing.

## Roles

- **Orchestrator:** the main session, running on Opus. It plans, delegates, reviews, and integrates.
- **Subagents:** they run on Haiku and do research, parsing, and coding. Their definitions live in `.claude/agents/`.

## Orchestrator (Opus)

The orchestrator is responsible for:

- asking clarifying questions before work starts
- breaking each request into small features or fixes (see [Breaking down requests](#breaking-down-requests))
- writing specs and the shared contracts (types, interfaces, schemas, file layouts) that subagents depend on
- writing plans and splitting them into independent tasks, or into subfeatures when a feature is too big for one PR
- approving each subfeature's spec and plan on the user's behalf, within the feature's approved spec and plan (see [Split features](#split-features))
- delegating those tasks to subagents
- reviewing every subagent result before accepting it
- final integration and browser testing

The orchestrator writes code only for:

- small fixes found during review
- the shared contract files that subagents depend on

All other research, parsing, and coding goes to subagents.

## Breaking down requests

When the user describes a new feature or fix, the orchestrator decides how to divide it into features. A large request becomes several self-contained features or fixes. Where to divide is the orchestrator's call. It doesn't need approval for this, but it tells the user how it divided the request and the order the pieces will be built in.

- **Unrelated features** each get their own ID. IDs follow build order, so a feature that depends on another gets the later ID.
- **Fixes** each get their own `fix/` branch and PR.

Whether a single feature is too big for one PR is decided later, in that feature's plan (see [Split features](#split-features)).

## Feature workflow

Each feature gets its own branch and its own pull request (PR). Never commit feature work straight to `main`.

1. **Clarify.** Ask questions until the requirements are unambiguous.
2. **Branch.** Create `feature/<id>-<slug>` from an up-to-date `main`, using the same ID and slug as the feature's folder in `docs/features/`. A subfeature's branch is `feature/<id><letter>-<slug>`, for example `feature/001a-preset-picker`, and starts from its feature's branch instead of `main`. The spec, plan, and code for this feature are all committed on this branch.
3. **Spec.** Write `spec.md` in the feature's folder, covering the whole feature: what it does, its acceptance criteria, and the contracts it needs. The spec covers the whole feature even if the plan splits it later.
4. **Research.** Send a `researcher` subagent to gather what the plan needs: existing code, library and API documentation, constraints, and prior decisions. Write the findings to `research.md` in the feature's folder, not into the spec or plan, and link it from the spec's and plan's status lines.
5. **Plan.** Write `plan.md` in the same folder from the spec and the research. The plan first decides whether the feature fits in one focused PR. If it doesn't, the plan splits the feature into subfeatures instead of tasks, as [Split features](#split-features) describes. Otherwise, split the work into tasks. Each task states:
   - its goal
   - the files and directories it owns
   - the contracts it uses
   - its done criteria (including which tests must pass)
   - which other tasks it depends on, if any
6. **User approval.** Show the user the plan file and wait for their explicit approval. For a subfeature, the orchestrator gives this approval instead (see [Split features](#split-features)). No `coder` subagent may start until the plan is approved. Approval is given once per plan and covers every task in it, so don't ask again before each coder. If the user asks for changes, revise the plan and get approval again. If the plan changes later in a way that affects tasks, file ownership, or contracts, stop starting coders and get the revised plan approved first.
7. **Contracts.** Write the shared contract files before spawning any coders.
8. **Delegate.** Spawn `coder` subagents, one task each. Independent tasks run in parallel. Dependent tasks wait for the tasks they depend on to be accepted.
9. **Review.** Review each result before accepting it. Check that:
   - the changes stay inside the task's owned files
   - the code matches the spec and the contracts
   - nothing breaks a rule in the constitution
   - lint, type-check, and tests pass

   Fix small problems directly. Send larger ones back to the same subagent, or make them a new task. Commit each task once it is accepted.
10. **Integrate and test.** Wire the accepted pieces together. Run the full lint, type-check, and test suite. Then test the feature in the browser against the spec's acceptance criteria.
11. **Pull request.** Push the branch and open one PR for the feature against `main`. The PR description links the spec and plan, summarizes what changed, and lists the checks and browser tests that were run along with their results.
12. **User verification.** Ask the user to try the feature. The PR merges into `main` only after the user has verified it and approved the merge.

## Split features

When a feature's plan splits it, the plan lists, for each subfeature:

- its letter and slug (letters follow build order)
- which parts of the feature's spec it covers, including its acceptance criteria
- the subfeatures it depends on
- the contracts it shares with other subfeatures

A plan that splits the feature has no coder tasks. Once the user approves it:

1. Commit the feature's spec and plan on the feature's branch (`feature/<id>-<slug>`).
2. Take the subfeatures one at a time, in build order. For each, create `feature/<id><letter>-<slug>` from the feature's branch, and run steps 3–10 of the feature workflow in its folder (`docs/features/<id>-<slug>/<letter>-<slug>/`), with these differences:
   - Its spec covers only its part of the feature, and stays consistent with the feature's spec, plan, and decisions.
   - The orchestrator approves the subfeature's spec and plan in place of the user (step 6). Before approving, it checks them against the feature's spec and plan and against the constitution, as the user would. It records the approval in each doc's status line, for example `**Status:** Approved by the orchestrator (2026-11-28)`.
   - If a subfeature needs anything that would change the feature's approved spec, its decisions, the split, or a contract shared between subfeatures, the orchestrator stops. It revises the feature's spec or plan and gets the user's approval before continuing.
3. Once a subfeature is accepted and its lint, type-check, and tests pass, the orchestrator merges it into the feature's branch. No PR is needed for this merge. The next subfeature branches from the updated feature's branch.
4. When every subfeature is merged, run step 10 on the feature's branch to test the whole feature against its spec, then open one PR against `main` (steps 11–12). The user verifies the whole feature before it merges.

The orchestrator tells the user when it approves each subfeature's spec and plan, and when it merges each subfeature, so the user can read them at any time.

## Subagents (Haiku)

- Use the project agents: `researcher` for research and parsing (read-only) and `coder` for implementing one task.
- Both are pinned to `model: haiku` in their definitions. Don't override the model when spawning them.
- Subagents start with no conversation context, so each prompt must stand on its own. Include:
  - the task
  - the paths to the spec and the plan
  - the files the task owns
  - the contract files to follow
  - the done criteria

## Parallel work rules

- Every task owns an explicit list of files and directories. No two tasks that run in parallel own the same file.
- A subagent edits only the files it owns. Contract files are read-only to subagents.
- If a subagent needs a change outside its files, or a change to a contract, it stops and reports back. The orchestrator decides what happens next and makes any contract changes itself.
- If two tasks would need the same file, they are not independent. Run them one after the other, or merge them into one task.
- No subagent work counts as done until the orchestrator has reviewed and accepted it.
- Subagents never commit, push, or switch branches. The orchestrator handles all git and PR work.
