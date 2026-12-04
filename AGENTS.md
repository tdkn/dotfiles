# AGENTS.md

This repository is linked as `~/.dotfiles`, and mise symlinks its files into
the home directory. A saved edit changes the user's real shell, Git, agents,
and apps, so keep changes small.

- Run `mise run ci:test` before finishing. It checks the repository's rules.
- Apply nothing (`mise bootstrap --yes`, `mise dotfiles apply`) unless asked.
- Follow the operating rules in `docs/t3-code-workflows.md` whenever
  a T3 Code workflow changes or is deployed.
