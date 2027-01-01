# Security policy

[Français](SECURITY.fr.md)

## Supported version

Only the **latest version** of each [channel](docs/install.md#channels) gets fixes. Installs check for updates on their
own every 10 minutes, so a fix reaches them as a new version; there are no patches for older versions.

## Reporting a vulnerability

Report it privately, never in a public issue, discussion or pull request:

1. open the repository's **Security** tab, then **Report a vulnerability**
   ([direct link](https://github.com/volchan/volchan-herd/security/advisories/new)): only the maintainer sees the report;
2. say what is affected (installer, update check, a mod, a script, the Windows core guard…), the setup version
   (`VERSION` in the clone or `"version"` in `~/.config/herdr-app/setup.json`), the system, the steps to reproduce and
   the impact;
3. leave real secrets out (tokens, calendar addresses, host names): describe them instead.

Reports in English or French are welcome. This is a personal project maintained on a best-effort basis: the report is
acknowledged, then fixed in a release; the advisory is published once installs have the fix, crediting the reporter
unless they prefer otherwise.

**Out of scope**: Herdr itself (report it to the Herdr project) and the external mods (report it to their origin, listed
in [THIRD_PARTY.md](THIRD_PARTY.md); here too when the setup's changes to them are involved).

## How releases are protected

- Each version is a tag, `v…`, signed with one of the setup's SSH keys. It holds only the files a version needs.
- The signature covers the version's name: a signed version published under another name, or in another channel, is
  refused.
- At install, the allowed keys (`setup/allowed_signers`) are kept in the Herdr folder, and updates are checked against
  them. A first install has only the list of its clone to check against: it trusts GitHub and the maintainer's account.
  So does an install run again from a new clone, or a setup folder put back, for the code it starts with; the versions are
  still checked with the keys kept.
- A key can change, and nobody has anything to do: each version names the keys of the next ones. An install that skipped
  versions reads their lists in order, and takes one only from a version signed by a key it already knows. A refused
  version never changes the keys kept.
- An update is also refused when the tag is not signed by one of those keys, has changed since this clone received it, or is
  older than the installed version (no downgrade or replay). A refused update leaves the install as it was.
- An older version is installed only when a person [asks for it by its number](docs/install.md#going-back-to-a-version),
  after the same checks, and never one from before the limit written in the installed version. Its known flaws come back
  with it.
- A commit that reaches the repository without a signed version (a merged pull request, a compromised account without
  the key) is never installed as an update. A clone with changes of its own, a ZIP download and
  [`--dev`](docs/install.md#working-on-the-setup) are installed as they are, without this check.
- External mods are downloaded at the exact commit recorded in `home/upstream.json`, then patched; a newer upstream
  commit is never taken silently.

## What installing the setup trusts

- **A mod is a program.** Herdr runs it without a sandbox, with the rights of the person's account: it can read and change
  their files, run commands and use the network. This goes for the setup's mods, the external ones and those added by hand.
- **The mods use the accounts already signed in**: `gh`, `az`, `ssh`, Docker, Claude Code. What is done in a mod, such as
  merging a pull request or deleting a branch, is done under that name.
- **Commands also run on the linked machines**, those added to Herdr, with the rights of the account used there: to read
  git, ports or containers, for example. Link only trusted machines.
- **Herdr's and Docker's install scripts are not checked.** When Herdr is missing, the installer runs the script of
  releases.herdr.dev; **Install Docker**, in the Containers window, runs the one of get.docker.com on a remote machine. Both
  run as downloaded: this setup can't check them. Installing Herdr and Docker by hand first avoids it.
- **Claude Code gets additions**, in each of its accounts here: in `settings.json`, a hook that runs one of the setup's
  scripts after an artifact is published, another that holds
  [permission requests](docs/claude-accounts.md#permission-requests) (macOS, Linux), and the program that opens links; the
  session-bar plugin when that mod is installed; a line in `CLAUDE.md` when Plannotator is. [Uninstall](README.md#uninstall)
  takes them out.

## What the setup doesn't protect against

- A program already running under the same account: it can do all that a mod can, and change the mods. An agent free to run
  any program is one: it can answer its own permission requests, with `hc keys` or the setup's hook. Claude Code's sandbox
  keeps it from both, unless it was [set to let it through](docs/claude-accounts.md#permission-requests).
- A mod added by hand, or a change made in the clone or the Herdr folder: nothing checks them.
- A flaw in Herdr or in an external mod. The recorded commit says which code runs, not that it is free of flaws.
