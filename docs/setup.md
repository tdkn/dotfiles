# Setup

The [Quick Start](../README.md#quick-start) installer automates the manual
setup below. It stops before changing anything when it finds a problem listed
under [Existing installations](#existing-installations), and it skips the
steps already done, so rerun it after fixing the problem.

## Manual setup

Clone the repository and link it as `~/.dotfiles`.

```sh
mkdir -p ~/ghq/github.com/tdkn
git clone https://github.com/tdkn/dotfiles.git ~/ghq/github.com/tdkn/dotfiles
cd ~/ghq/github.com/tdkn/dotfiles
ln -sfn ~/ghq/github.com/tdkn/dotfiles ~/.dotfiles
```

Install mise 2026.11.16 or later with the official installer.

```sh
curl -fsSL https://mise.run | sh
export PATH="$HOME/.local/bin:$PATH"
```

Trust, review, and apply the bootstrap from the repository directory.
`MISE_AUTO_ENV=true` is needed on the first run only. The first preview
leaves out packages, because previewing casks from third-party taps needs
Ruby 3, which mise installs only when it applies packages.

```sh
export MISE_AUTO_ENV=true
mise trust --all
mise bootstrap --dry-run --force-dotfiles --skip packages
mise bootstrap --yes --force-dotfiles
```

## mise

The official installer puts the binary in `~/.local/bin/mise`, and
`zsh/profile.d/40-local-bin.zsh` adds that directory to `PATH` once the
bootstrap links the zsh profile. Update mise with `mise self-update`.

If mise was installed with Homebrew, remove that copy after installing the
official binary so only one `mise` stays on `PATH`:

```sh
brew uninstall mise
```

## First run

Run the first bootstrap from the repository directory. Until the first apply
links the config into `~/.config/mise`, mise finds it only there.

`MISE_AUTO_ENV=true` loads the package configuration for this machine's
architecture. Later runs get the setting from the linked `miserc.toml`,
so the variable is needed on the first run only.

The bootstrap applies macOS settings, and some of them require Full Disk
Access for the terminal app. Grant it under Privacy & Security in System
Settings before applying.

## GitHub repository picker

Install [gh-q](https://github.com/tdkn/gh-q), the GitHub CLI
extension that finds, clones, and reuses repositories under `~/ghq`.
Its README describes the root directory and cache settings.

```sh
gh extension install tdkn/gh-q
```

Use `gh q` for interactive selection, `gh q get OWNER/REPO` for
direct access, and `gh q list` to find existing checkouts offline.
Run `q` or `q get OWNER/REPO` to also change to the selected repository.
Upgrade the extension with `gh extension upgrade q`.

## Intel Macs

Install the Xcode Command Line Tools before the bootstrap. On macOS 13, the
bootstrap installs [MacPorts](https://www.macports.org/) when it is missing
and syncs the ports tree before installing any ports. On other macOS versions,
install MacPorts manually first.

The MacPorts installer may add `PATH` lines to `~/.zprofile`. The bootstrap
replaces that file with the managed profile, which adds the MacPorts paths.

## Existing installations

- If `~/.gitconfig` is a symlink, migrate it to a regular file before applying
  the bootstrap. See [Git](git.md#shared-configuration).
- If `~/.apm` is a symlink, remove it first. See
  [Agent skills](agent-skills.md#migrating-a-symlinked-apm).

## Apply individual changes

After editing a dotfile mapping or a macOS preference, preview and apply the
affected configuration. For a dotfile, pass the destination path:

```sh
mise dotfiles apply --dry-run ~/.config/ghostty/config.ghostty
mise dotfiles apply ~/.config/ghostty/config.ghostty
```

If an existing file conflicts with the mapping, review it before passing
`--force` to replace it.

For macOS preferences:

```sh
mise bootstrap macos defaults apply --dry-run
mise bootstrap macos defaults apply
```
