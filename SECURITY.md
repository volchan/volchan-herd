# Security policy

[Français](SECURITY.fr.md)

## Supported version

Only the **latest version** of each [channel](docs/install.md#channels) gets fixes. Installs check for updates on their
own every 10 minutes, so a fix reaches them as a new version; there are no patches for older versions.

## Reporting a vulnerability

Report it privately, never in a public issue, discussion or pull request:

1. open the repository's **Security** tab, then **Report a vulnerability**
   ([direct link](../../security/advisories/new)): only the maintainer sees the report;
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

- Each version is a tag, `v…`, signed with the setup's SSH key. It holds only the files a version needs.
- The signature covers the version's name: a signed version published under another name, or in another channel, is
  refused.
- At install, the allowed signer (`setup/allowed_signers`) is kept in the Herdr folder, and updates are checked against
  it. A first install has only the key of its clone to check against.
- An update is also refused when the tag is not signed by that key, has changed since this clone received it, or is
  older than the installed version (no downgrade or replay). A refused update leaves the install as it was.
- A commit that reaches the repository without a signed version (a merged pull request, a compromised account without
  the key) is never installed as an update. A clone with changes of its own, a ZIP download and
  [`--dev`](docs/install.md#working-on-the-setup) are installed as they are, without this check.
- External mods are downloaded at the exact commit recorded in `home/upstream.json`, then patched; a newer upstream
  commit is never taken silently.
