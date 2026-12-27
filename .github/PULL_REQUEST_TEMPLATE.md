<!-- English or French welcome. / Français ou anglais, au choix. -->
<!-- Once the checks pass and the review is done, the pull request is merged as a single commit; the next signed release publishes it (see CONTRIBUTING.md). -->

## What and why



## How it was tested

Systems: <!-- macOS / Linux / Windows -->

## Checklist

- [ ] Changes only setup-owned files (`home/mods/<mod>/`, `home/bin/`, `lib/`, `docs/`, `setup/`, `install.*`…), not external mods, `setup/patches/` by hand, `VERSION` or `CHANGELOG*`
- [ ] Follows `home/DESIGN.md` (theme tokens, Lucide icons, no emoji, states, wording)
- [ ] Every text shown is in both `i18n/en.json` and `i18n/fr.json` (installer: `setup/i18n/`); French without "tu", English without "you"/"your" in the interface
- [ ] Docs updated in English and French (`README*`, `docs/<mod>.md` and `.fr.md`); screenshots that no longer match are listed here
- [ ] `herdr-app check ~/.config/herdr-app/mods/<mod>` passes for each changed mod
- [ ] `python3 setup/configure.py --demo` and `python3 setup/e2e.py` pass (installer changes), and the `--demo` of any changed script
- [ ] No personal data (real names, e-mail addresses, home paths, host names, tokens, calendar addresses)
- [ ] Commits follow Conventional Commits, in English, without gitmoji
