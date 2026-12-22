#!/bin/bash
# Set up a Mac from this repository: install mise and the Xcode Command Line
# Tools, clone the repository, link it as ~/.dotfiles, and run the first
# bootstrap. Each step skips what is already in place, so rerunning is safe.
#
#   /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/tdkn/dotfiles/main/install.sh)"
set -euo pipefail

readonly REPO_URL="https://github.com/tdkn/dotfiles.git"
readonly REPO_DIR="$HOME/ghq/github.com/tdkn/dotfiles"
readonly DOTFILES_LINK="$HOME/.dotfiles"
readonly DOCS="https://github.com/tdkn/dotfiles/blob/main/docs"
# The first release with `bootstrap macos command-line-tools` and Ruby for tap
# casks. Keep in step with min_version in .config/mise/config.toml, which mise
# reads only after the clone.
readonly MISE_MIN_VERSION="2026.11.16"

log() { printf '==> %s\n' "$*"; }
warn() { printf 'warning: %s\n' "$*" >&2; }
die() {
  printf 'error: %s\n' "$*" >&2
  exit 1
}

confirm() {
  local answer
  read -r -p "$1 [y/N] " answer </dev/tty || answer=
  [[ $answer == [yY] || $answer == [yY][eE][sS] ]]
}

usage() {
  cat <<'EOF'
Usage: install.sh

Set up this Mac from tdkn/dotfiles. The bootstrap plan is shown first and
applied after confirmation, replacing files that conflict with the dotfiles.
EOF
}

# Checks that change nothing, so a refusal leaves the machine untouched.
preflight() {
  [[ $(uname -s) == Darwin ]] || die "only macOS is supported"
  [[ $EUID -ne 0 ]] || die "run as your user, not as root"

  if [[ -L $DOTFILES_LINK ]]; then
    [[ $(readlink "$DOTFILES_LINK") == "$REPO_DIR" ]] ||
      die "$DOTFILES_LINK points to $(readlink "$DOTFILES_LINK"), not $REPO_DIR"
  elif [[ -e $DOTFILES_LINK ]]; then
    die "$DOTFILES_LINK exists and is not a symlink; move it aside first"
  fi
  [[ ! -L $HOME/.gitconfig ]] ||
    die "$HOME/.gitconfig is a symlink; see $DOCS/git.md#shared-configuration"
  [[ ! -L $HOME/.apm ]] ||
    die "$HOME/.apm is a symlink; see $DOCS/agent-skills.md#migrating-a-symlinked-apm"

  # TCC protects this directory, so listing it succeeds only with Full Disk Access.
  # The per-user one under ~/Library does not exist on every macOS version.
  if ! ls "/Library/Application Support/com.apple.TCC" >/dev/null 2>&1; then
    warn "the terminal may lack Full Disk Access, which some macOS settings need;"
    warn "grant it in System Settings, restart the terminal, and rerun"
    open "x-apple.systempreferences:com.apple.preference.security?Privacy_AllFiles" || true
    confirm "Continue without it?" || die "stopped before changing anything"
  fi
}

install_mise() {
  if [[ ! -x $HOME/.local/bin/mise ]]; then
    log "Installing mise"
    # Hides the installer's closing hint to append mise activation to ~/.zshrc,
    # which the bootstrap links to a zsh config that already activates mise.
    curl -fsSL https://mise.run | MISE_INSTALL_HELP=0 sh
  fi
  export PATH="$HOME/.local/bin:$PATH"

  local version
  version=$(mise --version | cut -d' ' -f1)
  if [[ $(printf '%s\n' "$MISE_MIN_VERSION" "$version" | sort -V | head -n1) != "$MISE_MIN_VERSION" ]]; then
    log "Updating mise $version"
    mise self-update --yes
  fi
}

clone_repository() {
  if [[ -d $REPO_DIR/.git ]]; then
    log "Using the checkout at $REPO_DIR"
    return
  fi
  log "Cloning $REPO_URL"
  mkdir -p "$(dirname "$REPO_DIR")"
  git clone "$REPO_URL" "$REPO_DIR"
}

run_bootstrap() {
  cd "$REPO_DIR"
  # Later runs read auto_env from the linked miserc.toml.
  export MISE_AUTO_ENV=true
  mise trust --all
  # Previewing casks from third-party taps needs Ruby 3, which mise installs
  # only when it applies packages, so the preview leaves packages out.
  mise bootstrap --dry-run --force-dotfiles --skip packages
  log "The plan above leaves out packages: Homebrew or MacPorts, casks, and App Store apps."
  if ! confirm "Apply this plan and install the packages?"; then
    log "Not applied. Rerun the installer to continue."
    exit 0
  fi
  mise bootstrap --yes --force-dotfiles
}

main() {
  case ${1-} in
    "") ;;
    -h | --help)
      usage
      return
      ;;
    *)
      usage >&2
      die "unknown option: $1"
      ;;
  esac

  if ! { : </dev/tty; } 2>/dev/null; then
    die "no terminal to confirm the plan in; run this in Terminal"
  fi
  # An untrusted mise.toml in the starting directory would stop every mise command.
  cd "$HOME"
  preflight
  install_mise
  # Provides git on a fresh Mac, without the GUI dialog.
  mise bootstrap macos command-line-tools apply
  clone_repository
  [[ -L $DOTFILES_LINK ]] || ln -s "$REPO_DIR" "$DOTFILES_LINK"
  run_bootstrap

  printf '\nDone. Open a new terminal, then finish the steps that need you:\n'
  # Only the Apple Silicon config declares App Store apps.
  if [[ $(uname -m) == arm64 ]]; then
    printf '  - Sign in to the App Store, then run: mise bootstrap packages apply --manager mas\n'
  fi
  printf '  - Run: gh auth login && gh extension install tdkn/gh-q\nDetails: %s\n' "$DOCS/setup.md"
}

# Calling main last keeps a partially downloaded script from running.
main "$@"
