export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin"
autoload -Uz vcs_info; precmd() { vcs_info }; zstyle ':vcs_info:git:*' formats ' %F{magenta}%b%f'; setopt prompt_subst
PROMPT='%F{cyan}%~%f${vcs_info_msg_0_} %F{green}❯%f '
[[ $PWD == /private/tmp/* ]] && cd "${PWD#/private}"
