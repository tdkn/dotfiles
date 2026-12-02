---
name: review-perspectives
description: >-
  Derive review perspectives from what a change does and order them by
  expected harm. Use at the start of any review (a pull request, a branch
  diff, a self-review of changes you made, or a newly authored file), even
  when the request is only "review this", and when writing a prompt for a
  reviewer agent or another model. Not for a quick diff glance that only
  confirms what is being committed.
---

# Review Perspectives

Derive review perspectives from what the change does rather than from a
generic checklist. The change may be code, documents, configuration, or
any other files.

When steering your own review, keep the perspectives as internal notes —
do not show them to the user unless asked. When handing them to a reviewer
agent or another model, include the change's intent (and non-obvious
context from step 1) and state whether severe defects outside the list
should still be reported (yes by default; no if the user limited the
scope).

## Workflow

1. Inspect what the change does, its stated intent (PR description, commit
   messages, linked issues), and relevant callers, tests, or docs. Hold off
   on hunting for defects until the perspectives are set.
2. If the user limited the review to specific perspectives (e.g., "only
   check security"), use only those. Otherwise, derive perspectives from
   the change's purpose and traits
   ([Traits and perspectives](#traits-and-perspectives)), including any the
   user asked to emphasize.
3. Write each perspective with concrete targets and failure scenarios
   ([Writing a perspective](#writing-a-perspective)).
4. Order them as described in [Order](#order).

## Traits and perspectives

Start with **Purpose**: whether the change does what it is meant to do
(including failure paths), preserves behavior that should not change, and
stays within scope. Then add a perspective for each matching trait below,
plus any other risk specific to this change. A document or configuration
change inherits the traits of the behavior it specifies or controls. Omit
unrequested perspectives with nothing concrete to check; aim for 2–3 on
small changes and rarely more than 8.

- **Input handling** — accepts input across a trust boundary (users,
  network, files, other services): validation, size limits, and injection
  as a query, command, path, or instruction.
- **Security and privacy** — changes authorization or touches credentials,
  secrets, or personal data: access control, credential scope, and leaks
  through logs, errors, or output.
- **Data compatibility** — changes stored data, a schema, or a file
  format: migration, existing data, old/new coexistence, data loss, and
  rollback.
- **Interface compatibility** — changes a public interface (API, library
  export, CLI, config key, event): existing callers, defaults, deprecation,
  and versioning.
- **Failure handling** — has external side effects (DB, files, services,
  messages): partial failure, retries and duplicates, timeouts, error
  surfacing (including diagnostic logs/metrics), and undo.
- **Concurrency** — runs concurrently or shares state across threads,
  processes, requests, or instances: races, locking, ordering, and cache
  consistency.
- **Edge cases** — parses or computes over uncontrolled values: empty,
  missing, and boundary values, unusual characters/encodings, and time
  zones.
- **Performance** — handles growing inputs or sits on a hot path:
  complexity, queries/calls per operation, memory, and paid or
  rate-limited services.
- **User experience** — changes what users see or interact with: loading,
  empty, and error states, accessibility, localization, and
  devices/displays.
- **Portability** — depends on OS, runtime version, device, or locale:
  each supported environment and broken assumptions.
- **Dependency risk** — adds or upgrades a dependency: maintenance,
  license, size, vulnerabilities, version diff, and overlap with existing
  code.
- **Rollout** — changes build, release, CI, or environment config, or
  requires ordered deploys: each target environment, old/new coexistence,
  and rollback.
- **Maintainability** — adds or restructures substantial code: overlap
  with existing code/libraries, speculative code, structure, naming, and
  duplication.
- **Tests** — changes behavior or refactors behavior-preserving code:
  coverage of new behavior and failure paths, whether tests actually fail
  on breakage, and regression coverage.
- **Docs** — changes reference docs, specs, examples, or the behavior they
  describe: alignment with current behavior and decisions (including
  untouched docs), and actionability for readers.

## Writing a perspective

Give each perspective a name, concrete targets (files, functions,
endpoints, or mechanisms), and scenarios to check. Put each check under
the single perspective where it fits best rather than repeating it across
overlapping ones.

Frame checks as open questions, not verdicts:
- Good: "Whether an interrupted save can leave a half-written file."
- Avoid: "An interrupted save leaves a half-written file."

## Order

1. User-requested perspectives first, in the order given.
2. **Purpose** next (unless the review is limited to user-requested
   perspectives).
3. Remaining perspectives by expected harm (likelihood × severity) in this
   change.

## Example

Web app sign-up form (`SignUpForm.tsx`, `POST /signup` in
`src/routes/signup.ts`, `createAccount` in `src/services/users.ts`):

1. **Purpose**: whether a valid `POST /signup` creates one row in `users`,
   and whether field errors from `src/routes/signup.ts` map back to inputs
   in `SignUpForm.tsx`.
2. **Security and privacy**: whether `createAccount` hashes `password`
   before storage, whether `POST /signup` rate-limits attempts, and whether
   logging middleware can record raw `email` or `password`.
3. **Input handling**: whether `POST /signup` validates all fields on the
   server independently of `SignUpForm.tsx`, and whether `displayName` is
   escaped in profile views.
4. **User experience**: whether `SignUpForm.tsx` works with keyboard and
   screen reader, and how it behaves while pending or failing.
5. **Tests**: whether `signup.test.ts` fails if `createAccount` stops
   rejecting duplicate emails.

CLI settings migration (`~/.mytool.json` from flat to nested in
`src/config/load.ts` and `src/config/save.ts`):

1. **Purpose**: whether `saveConfig` and `loadConfig` round-trip all
   settings without loss or mutation.
2. **Data compatibility**: whether `loadConfig` reads v1 `~/.mytool.json`,
   how older CLIs handle v2 files, and whether an interrupted
   `migrateConfig` can truncate `~/.mytool.json`.
3. **Interface compatibility**: whether external scripts or
   `mytool config get/set` using top-level keys still work or fail clearly.
4. **Tests**: whether `config.test.ts` loads a v1 fixture and tests
   rollback on write failure.
5. **Docs**: whether the sample in `docs/configuration.md` and `--help`
   match the new schema and load cleanly.
