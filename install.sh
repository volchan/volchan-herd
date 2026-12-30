#!/bin/sh
# Installs Herdr (if missing) and this setup, on macOS or Linux. Run from the cloned repository:
#   ./install.sh                 the base of the setup, no optional mod (Herdr offers them; setup/configure.py --add a,b)
#   ./install.sh --all           also every optional mod
#   ./install.sh --mods a,b      also these (./install.sh --list for the ids)
#   ./install.sh --channel beta   the versions to follow: alpha, beta, rc or stable (default); a clone just made takes the newest
#   ./install.sh --like <file>   the mods and language of another machine's setup.json
#   --lang fr|en                 the language (messages, mods); without it a first install in a terminal asks it,
#                                with the system's preselected; otherwise the installed one, else the system's.
# Asks nothing else, and nothing when not run from a terminal.
# Exit codes: 0 done; 2 a person must do something first, said on a last line starting with "ACTION:" when stdout is
# not a terminal (agents, scripts), as a sentence and the command to run again in a terminal; 1 failure.
set -eu
cd "$(dirname "$0")"
os=$(uname -s)
orig_path=$PATH
again="./install.sh${*:+ $*}"
export PATH="$HOME/.local/bin:$PATH"

need() { command -v "$1" >/dev/null 2>&1; }
py_runs() { need python3 && python3 -c 'import sys' >/dev/null 2>&1; }
# A Python 3 the setup can run: 3.9 or later.
py_ok() { need python3 && python3 -c 'import sys; sys.exit(sys.version_info < (3, 9))' >/dev/null 2>&1; }
# What the setup's scripts need. ssh-keygen checks a version's signature: Arch and openSUSE can install git without it.
tools_ok() { py_runs && need git && need ssh-keygen; }
# A step only a person can do: sh.stop.<what> in a terminal, sh.action.<what> on an ACTION: line otherwise.
action() {
  if [ -t 1 ]; then echo; msg "sh.stop.$1" "${2:-}"; msg sh.runAgain "$again"; else echo "ACTION: $(msg "sh.action.$1" "${2:-}")"; fi
  exit 2
}
# A message of setup/i18n/<lang>.json (one line each, read without jq), its {placeholder} filled in with $2.
msg() {
  m=$(sed -n "s/^  \"$1\": \"\(.*\)\",\{0,1\}\$/\1/p" "setup/i18n/$lang.json" | sed 's/\\"/"/g; s/\\\\/\\/g')
  [ $# -ge 2 ] && case "$m" in *"{"*"}"*) m="${m%%\{*}$2${m#*\}}" ;; esac
  printf '%s\n' "$m"
}
sudo_ok() { [ "$(id -u)" = 0 ] || sudo -n true 2>/dev/null || [ -t 0 ]; }
as_root() { if [ "$(id -u)" = 0 ]; then "$@"; else sudo "$@"; fi; }

# Language: --lang, else the installed one, else the system's (asked on a first install from a terminal).
lang=
like=
prev=
# --help, --list and --doctor only look, wherever they stand: nothing is asked and nothing is installed.
look=
for a in "$@"; do
  [ "$prev" = --lang ] && lang=$a; [ "$prev" = --like ] && like=$a; prev=$a
  case "$a" in -h|--help|--list|--doctor) look=1 ;; esac
done
setup_json="${HERDR_APP_HOME:-$HOME/.config/herdr-app}/setup.json"
installed=
[ -f "$setup_json" ] && installed=$(sed -n 's/.*"lang": *"\([a-z]*\)".*/\1/p' "$setup_json" | head -n 1)
[ -z "$installed" ] && [ -f "$like" ] && installed=$(sed -n 's/.*"lang": *"\([a-z]*\)".*/\1/p' "$like" | head -n 1)
if [ "$os" = Darwin ]; then sys=$(defaults read -g AppleLanguages 2>/dev/null | sed -n 's/^[ (]*"\{0,1\}\([a-z][a-z]\).*/\1/p' | head -n 1)
else sys=${LC_ALL:-${LC_MESSAGES:-${LANG:-}}}; fi
case "$sys" in fr*) sys=fr ;; *) sys=en ;; esac
ask=
case "$lang" in fr|en) ;; *) lang=${installed:-}; case "$lang" in fr|en) ;; *) lang=$sys; ask=1 ;; esac ;; esac
[ -z "$look" ] || ask=
if [ -n "$ask" ] && [ -t 0 ] && [ -t 1 ]; then
  # Arrows (or 1 / 2) move the choice, Enter takes it; the system's language starts selected.
  sel=$lang sysl=$lang esc=$(printf '\033')
  old=$(stty -g); stty -icanon -echo min 1 time 0
  trap 'stty "$old"; exit 130' INT
  printf '%s\n' "$(msg lang.title)"
  while :; do
    for c in fr en; do
      name=Français; [ "$c" = en ] && name=English
      note=; [ "$c" = "$sysl" ] && note=$(msg lang.system)
      if [ "$c" = "$sel" ]; then printf '\033[2K\033[36m  > %-10s%s\033[0m\n' "$name" "$note"; else printf '\033[2K    %-10s%s\n' "$name" "$note"; fi
    done
    printf '\033[2K%s\n' "$(msg lang.enterKeeps)"
    key=$(dd bs=1 count=1 2>/dev/null)
    [ "$key" = "$esc" ] && key=$key$(dd bs=2 count=1 2>/dev/null)
    [ -z "$key" ] && break
    if [ "$key" = "$esc[A" ] || [ "$key" = 1 ]; then sel=fr; fi
    if [ "$key" = "$esc[B" ] || [ "$key" = 2 ]; then sel=en; fi
    printf '\033[3A'
  done
  stty "$old"; trap - INT
  lang=$sel
  echo
elif [ -n "$ask" ]; then
  msg lang.auto
fi
set -- "$@" --lang "$lang"

if [ -n "$look" ]; then
  # Without Python there is nothing to run, so it says what to do instead of failing.
  py_runs || action python
  py_ok || action pythonOld
  exec python3 setup/configure.py "$@"
fi

# Herdr has no build for musl: its installer would leave an app that can't start.
if ! need herdr-app && ldd --version 2>&1 | grep -qi musl; then msg sh.musl >&2; exit 1; fi

if py_runs && ! py_ok; then action pythonOld; fi
if ! tools_ok; then
  if [ "$os" = Darwin ]; then
    xcode-select --install >/dev/null 2>&1 || true
    action clt
  fi
  # curl only when it is missing: RHEL's curl-minimal, which has it too, conflicts with the package curl.
  pkgs="git fontconfig" hand=
  need curl || pkgs="$pkgs curl"
  if need apt-get; then cmd="apt-get update && apt-get install -y python3 $pkgs openssh-client"
  elif need dnf; then cmd="dnf install -y python3 $pkgs openssh-clients"
  elif need pacman; then
    # Never "pacman -Sy": what is installed after it is a partial upgrade, which Arch doesn't support. Without -y, the versions are those of
    # the last full upgrade. When the mirrors no longer have them, upgrading the whole system is for the person to run.
    pkgs="python $pkgs openssh"
    cmd="pacman -S --needed --noconfirm $pkgs" hand="pacman -Syu --needed $pkgs"
  elif need zypper; then cmd="zypper install -y python3 $pkgs openssh-clients"
  else action pkgs
  fi
  sudo_ok || action sudo "${hand:-$cmd}"
  # Judged by what is there: zypper's code isn't 0 either when only a package's script failed.
  as_root sh -c "$cmd" || true
  tools_ok || action pkgsFailed "${hand:-$cmd}"
fi
py_ok || action pythonOld

if ! need herdr-app; then
  msg sh.installingHerdr
  need curl || action curl
  # Downloaded whole first: a cut connection must not run half a script.
  if t=$(mktemp) && curl -fsSL https://releases.herdr.dev/app/install.sh -o "$t" && sh "$t"; then r=0; else r=1; fi
  rm -f "$t"
  [ $r = 0 ] || { msg sh.herdrFailed >&2; exit 1; }
fi

python3 setup/configure.py "$@"

# Only when herdr-app or hc is reachable through ~/.local/bin alone.
for c in herdr-app hc; do
  if [ -x "$HOME/.local/bin/$c" ] && ! (PATH=$orig_path; command -v "$c" >/dev/null 2>&1); then msg sh.addPath; break; fi
done
keys=other; [ "$os" = Darwin ] && keys=mac
herdr-app do layout.switch '{"name":"islands"}' >/dev/null 2>&1 || msg "sh.openLayout.$keys"
echo
msg sh.done "$(cat VERSION 2>/dev/null)"
msg sh.next
msg sh.back
