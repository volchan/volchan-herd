# auto-title

- Bilingual popup, `service.js` errors and install tab name.
- Release hashes are pinned in `SHA256SUMS.pinned` (`<version> <sha256> <asset>`): `install.sh` and `install.ps1` no longer download the release's `SHA256SUMS`, so a replaced release cannot vouch for itself. Never take upstream's installers as they are.
- A new upstream version needs its hashes added to `SHA256SUMS.pinned`, after checking the release, or the install fails on purpose.
- Check: `pinned-install.check.mjs`.
- `mod.json`: a palette entry opens the Auto Title window (Herdr lists no mod by itself). Keep it.
