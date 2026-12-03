---
name: clone-repo
description: >
  Clone remote Git repositories under ghq and register them with GitButler.
  Use when asked to clone a repository or when work requires a local checkout
  that does not exist. Do not use for creating repositories or worktrees,
  or when remote-only inspection suffices.
---

# Clone Repository

## Resolve

- Identify the exact host, owner, and repository; use `gh` if needed.
  Ask only if the target remains ambiguous.
- Find existing checkouts with `ghq list --full-path --exact OWNER/REPO`.
  Verify `origin` with `git -C "$repo_path" remote get-url origin`, comparing
  repository identities across SSH and HTTPS URLs and ignoring a `.git` suffix.
- Reuse a matching checkout without updating it or switching branches.

## Clone

```sh
ghq get OWNER/REPO
```

For non-GitHub repositories, pass the full remote URL to `ghq get`.
Use the default HTTPS clone for GitHub unless another protocol or clone mode
is requested. Do not use `--update` to obtain an existing checkout.

- For an explicitly requested destination outside ghq, use `git clone`
  at that destination and report that it is not ghq-managed.
- If ghq is missing, report it rather than silently cloning elsewhere.
- On GitHub authentication failure, check `gh auth status`. Never embed
  tokens in URLs, change authentication settings, or overwrite a directory
  to work around a clone failure.

## Register and verify

Resolve the resulting checkout's full path using `ghq list --full-path`
or the explicitly requested destination. Verify its repository identity
and assign the path to `repo_path`. For a new or reused working checkout, run:

```sh
but -C "$repo_path" status
```

This registers the project with GitButler without opening its GUI or TUI.
Skip registration for an explicitly requested bare clone.
If the command fails, report its actual error separately from the clone
result; do not change the target branch or run repair commands unless asked.

`ghq get` requires network access and normally writes outside the current
workspace. `but` also writes project state outside the working tree. Use the
required sandbox permissions for both commands rather than changing the
clone destination or skipping registration.

Report the checkout path, whether it was cloned or reused, and the GitButler
result. Cloning alone does not authorize installing dependencies, running
builds, or changing the checkout.
