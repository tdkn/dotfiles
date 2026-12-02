# T3 Code workflows

`t3/workflows/` holds workflows for the T3 Code server. Mise copies its `.ts`
files into `~/.t3/workflows/`, where T3 Code loads them. Enable
**Settings → Labs → Workflows** first. The server uses `bun` to read settings
files. For the workflow API, see the
[`t3-workflows` skill](../agents/skills/t3-workflows/SKILL.md), copied from
the installed T3 Code release.

## Layout

| Repository                                | Deployed to                          | Holds                                            |
| ----------------------------------------- | ------------------------------------ | ------------------------------------------------ |
| `t3/workflows/<name>.ts`                  | `~/.t3/workflows/<name>.ts`          | Workflow definitions and all of their step names |
| `t3/workflows/lib/*.ts`                   | `~/.t3/workflows/lib/*.ts`           | Helpers, with no workflows or steps              |
| `t3/workflows/config/<name>.example.toml` | Not deployed                         | A settings example that describes the workflow   |
| Not tracked                               | `~/.t3/workflows/config/<name>.toml` | Local settings for `<name>.ts`                   |

T3 Code loads only the top-level files and ignores `lib/` and `config/`.
`lib/config.ts` reads `config/<name>.toml` next to its deployed copy, so the
mapping in `.config/mise/conf.d/40-dotfiles.toml` must stay in copy mode.

## Set up a workflow

Read the example's comments for what the workflow does and needs,
then copy it and fill in the values. Settings hold private values
such as logins and project IDs, so keep them out of the repository.

```sh
mkdir -p ~/.t3/workflows/config
cp ~/.dotfiles/t3/workflows/config/<name>.example.toml ~/.t3/workflows/config/<name>.toml
```

Each run reads its settings at start, so a change needs no deploy or restart.
A setting read when the workflow loads, such as a trigger's interval, applies
after a restart instead. The example's comments say which settings those are.

## Deploy

List the workflow files that differ, then apply them by their deployed paths.
Mise does not accept a folder or a pattern as a target.

```sh
mise dotfiles status -v | grep '.t3/workflows/'
mise dotfiles apply --dry-run "$HOME/.t3/workflows/lib/<helper>.ts" "$HOME/.t3/workflows/<name>.ts"
mise dotfiles apply "$HOME/.t3/workflows/lib/<helper>.ts" "$HOME/.t3/workflows/<name>.ts"
```

## Add a workflow

Add `t3/workflows/<name>.ts` and its helpers under `lib/`. Read settings with
`loadConfig("<name>", parse)` from `lib/config.ts`, and prefix store keys with
`<name>/`. Describe what the workflow does and needs in the comments of
`config/<name>.example.toml`, or at the top of `<name>.ts` if it has no
settings. No mise or documentation change is needed.

## Operating rules

Agents must check these rules themselves whenever they change, deploy, rename,
or remove a workflow, instead of relying on the user to remember them.

- **Check for unfinished runs** before every deploy or restart:
  `t3 workflow list --status running`, and the same for `waiting` and `paused`.
- **Raise `version` only for unfinished runs.** T3 Code never detects a
  changed body. When unfinished runs use the version you change, raise it and
  keep the old definition until those runs end. Otherwise, edit in place.
- **Keep definitions and step names in the top-level file.** Keep a workflow
  that calls `T3.start()` or `invoke()` in the same file as its target. The
  call pins the target's version, and importing another top-level file
  registers its workflows twice and keeps a stale handle after reloads.
- **Restart after a helper change.** T3 Code reloads a top-level file when it
  changes, but keeps each helper as first loaded until the server restarts.
  Deploy a new helper with or before its definition, because a definition that
  fails to load stays failed until its own file changes again.
- **Restart only with no unfinished runs.** At startup, T3 Code does not check
  them, so a removed version leaves its runs retired. A restart also ends any
  agent running inside T3 Code, so ask the user to restart.
- **Keep run keys stable.** A run's key keeps the same work from starting
  twice, and keys in a new format match no earlier run. Before changing the
  format, check completed runs too with `t3 workflow list --status completed`,
  and handle any work that the new keys would start again.
- **Rename or remove a workflow completely.** A workflow's name is its
  identity, and mise does not remove deployed copies whose source is gone.
  Delete the old deployed files first so that two workflows never start the
  same work. Then delete its settings file and its store keys, which
  `t3 workflow store list <name>/` lists and `t3 workflow store delete` removes.
- **Confirm each deploy.** In `~/.t3/userdata/logs/server.trace.ndjson*`, look
  for `Workflows registered` or `A workflow definitions file was not loaded`.
  The log rotates often, so the latest entry can be in a numbered file. Then
  check that the next run appears in `t3 workflow list`.
