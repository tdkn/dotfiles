q() {
  local dir
  dir=$(gh q "$@") && cd "$dir"
}
