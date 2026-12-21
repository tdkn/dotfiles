# dotfiles

A reproducible macOS development environment powered by [mise](https://mise.jdx.dev/).
One bootstrap links the dotfiles, installs packages and tools, and applies macOS
settings. Homebrew installs formulae on Apple Silicon, MacPorts installs ports
on Intel, and mise installs apps and fonts from casks on both architectures.

## Quick Start

Grant Terminal Full Disk Access under Privacy & Security in System
Settings, because some of the macOS settings require it. Then run
[install.sh](install.sh) in Terminal. It installs mise and the Xcode
Command Line Tools, clones the repository, links it as `~/.dotfiles`, and
applies the bootstrap once you confirm its plan. Rerunning it is safe.

```sh
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/tdkn/dotfiles/main/install.sh)"
```

Read [Setup](docs/setup.md) for the manual steps, and before the first
bootstrap on an Intel Mac or on a machine that already has dotfiles.

## Usage

Rerun the bootstrap after changing the configuration, and check the
environment at any time.

```sh
mise bootstrap --dry-run --force-dotfiles
mise bootstrap --yes --force-dotfiles
mise bootstrap status --missing
mise doctor
```

For periodic updates, run the bootstrap with `--upgrade` to update installed
packages and tools within their configured version constraints.

```sh
mise bootstrap --upgrade --yes --force-dotfiles
```

## Documentation

- [Setup](docs/setup.md): requirements, Intel Macs, and existing installations.
- [Packages](docs/packages.md): Homebrew, MacPorts, and macOS apps.
- [Tailscale](docs/tailscale.md): setup and connectivity between Macs.
- [Agent skills](docs/agent-skills.md): local and third-party agent skills.
- [Git](docs/git.md): shared Git configuration, commit signing, and secret scanning.
- [T3 Code workflows](docs/t3-code-workflows.md): workflow layout, deployment, and operating rules.

## License

MIT
