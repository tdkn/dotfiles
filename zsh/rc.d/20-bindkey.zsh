# Keep ZLE in emacs mode even when EDITOR/VISUAL point to vi-like editors.
bindkey -e

bindkey '^W' backward-kill-word
bindkey '^[^H' backward-kill-word
bindkey '^[^?' backward-kill-word

# Treat "/" and "=" as word boundaries so word motions and deletions stop at path components and option values.
WORDCHARS=${WORDCHARS//[\/=]/}
