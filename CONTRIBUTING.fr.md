# Contribuer à Volchan's Herd

[English](CONTRIBUTING.md)

Signalements de bugs, idées, corrections de la documentation et pull requests sont les bienvenus, **en français ou en
anglais**.

- **Questions et idées à discuter** : [Discussions](../../discussions).
- **Bugs et demandes de fonctionnalité ou de mod** : [Issues](../../issues/new/choose), avec les formulaires prévus.
- **Problèmes de sécurité** : jamais dans une issue publique ; voir [SECURITY.fr.md](SECURITY.fr.md).
- Chaque participation suit le [code de conduite](CODE_OF_CONDUCT.md).
- **Avec un agent de code** : lui faire lire [AGENTS.md](AGENTS.md) (en anglais), qui complète cette page.

## Comment une pull request est intégrée

1. Sept contrôles tournent sur GitHub, sous macOS, Linux et Windows. Ils doivent tous passer. Pour une personne
   extérieure au projet, ils démarrent une fois autorisés par le mainteneur. Un changement de l'installeur le lance aussi
   sur six distributions Linux : un échec y est regardé, mais ne bloque pas à lui seul, car ces systèmes changent d'eux-mêmes.
2. Le mainteneur relit la pull request ici.
3. Une fois prête, elle est fusionnée dans `main` en un seul commit, qui garde son auteur.
4. Une version la publie ensuite : signée, faite quand il y a de quoi, dans un [canal](docs/install.fr.md#canaux)
   (alpha, beta, rc ou stable).

Les installations ne suivent jamais `main` : une modification fusionnée n'arrive chez personne avant sa version.

## D'un clone à une pull request

Il faut git, Python 3.9 ou plus récent, [Herdr](https://herdr.dev) et le réseau. Node 20 ou plus récent et TypeScript
(`npm install -g typescript`) complètent les vérifications : GitHub ne contrôle ni les types, ni le chargement d'un mod dans Herdr.
Les commandes se tapent à la racine du clone. Sous Windows, `python3` devient `python`.

1. **Obtenir une copie**, avec [`gh`, l'outil de GitHub](https://cli.github.com), puis une branche. La fin de la première
   ligne empêche Git pour Windows de modifier les fichiers, ce qui ferait échouer des vérifications :

   ```sh
   gh repo fork volchan/volchan-herd --clone -- -c core.autocrlf=false
   cd volchan-herd
   git switch -c fix/my-change
   ```

2. **L'installer dans un dossier Herdr à part**, et laisser tourner : chaque enregistrement dans le clone arrive dans ce
   dossier en moins d'une seconde, jusqu'à Ctrl-C.

   ```sh
   python3 setup/configure.py --dev --home ~/herd-dev
   ```

   Les réglages, les raccourcis et la place des blocs n'y viennent qu'à la première installation : pour les essayer,
   retirer l'essai comme indiqué plus bas et le recommencer. Le dossier Herdr habituel et les réglages de Claude Code ne
   sont pas touchés. Dans un autre terminal, `--add` y met des mods optionnels :
   `python3 setup/configure.py --add calendar-day --home ~/herd-dev` (`--list` les nomme).

3. **Ouvrir un second Herdr sur ce dossier**, depuis un terminal qui ne sert qu'à cela (sous Windows, la variable y reste
   définie) :

   ```sh
   HERDR_APP_HOME=~/herd-dev herdr-app                          # macOS, Linux
   $env:HERDR_APP_HOME = "$HOME\herd-dev"; herdr-app            # Windows, PowerShell
   ```

   **Seul le dossier est séparé :**
   - ses espaces et ses terminaux sont ceux du Herdr habituel : en fermer un ici le ferme aussi là-bas, et arrête ce qui y
     tourne ;
   - ses mods agissent pour de vrai, sur les branches ou les pull requests par exemple ;
   - les règles par dossier sont aussi celles du Herdr habituel : choisir **Plus tard** dans son accueil, et ne pas les
     changer dans sa fenêtre Volchan's Herd.

4. **Faire la modification**, dans [les bons fichiers](#où-modifier-quoi) et selon
   [les règles](#règles-pour-une-modification).
5. **Vérifier**, mettre les fichiers dans un commit, puis chercher les données personnelles dans les commits : ce qui est
   envoyé est public aussitôt.

   ```sh
   python3 setup/checks
   git add <fichiers>
   git commit -m "fix(<mod>): <what changes>"
   python3 setup/leaks.py origin/main..HEAD
   ```

6. **Ouvrir la pull request** : `git push -u origin fix/my-change`, puis `gh pr create`. Son formulaire liste ce qu'il
   reste à regarder.

Pour retirer l'essai, arrêter `--dev` avec Ctrl-C, fermer le second Herdr, lancer
`python3 setup/configure.py --uninstall --home ~/herd-dev`, puis supprimer `herd-dev` et les dossiers `herd-dev.…` voisins.

## Où modifier quoi

| Pour modifier | Fichiers |
|---------------|----------|
| Un mod fait pour ce setup (calendar-day, containers, devpod-controls, gh-project, port-forward, pull-requests, stats-panel, timesheet, volchan-herd, islands-changes, islands-menu, islands-toast…) | `home/mods/<mod>/` |
| Ce que plusieurs mods partagent (`i18n.js`, `dialog.js`, `drag.js`, `ssh.js`…) | `lib/`, voir [Utilitaires partagés](#utilitaires-partagés) |
| Raccourcis, réglages, thème, scripts | `home/keys*.json`, `home/settings.json`, `home/themes/`, `home/bin/` |
| L'installeur et les mises à jour | `setup/configure.py`, `setup/i18n/`, `setup/mods.json`, `install.sh`, `install.ps1` |
| La documentation | `README.md` / `README.fr.md`, `docs/<mod>.md` / `docs/<mod>.fr.md`, `INSTALL.md` / `INSTALL.fr.md` |
| Le plugin Claude Code de session-bar | `claude-plugins/session-bar/` |
| Les captures d'écran | `showcase/docs/`, voir [Captures d'écran](#captures-décran) |

La disposition par défaut est `home/layouts/islands.json`, à modifier à la main ; une mise à jour n'apporte que ses
nouveaux blocs aux installations existantes.

Pas à la main :

- **Les mods externes** (filetree, file-icons, session-bar, git-graph, auto-title, revive, les mods islands-agents,
  islands-pane, islands-spaces, islands-tabs et islands-workspace-chrome) ne sont pas stockés ici : ils sont téléchargés
  depuis leur origine (`home/upstream.json`) puis modifiés par `setup/patches/`. Corriger un problème dans le projet
  d'origine. Quand il vient des modifications du setup, modifier le mod dans le dossier d'essai
  (`~/herd-dev/mods/<mod>/` ; `--add` y met un mod optionnel), puis lancer
  `python3 setup/configure.py --patch <mod> --home ~/herd-dev`, qui écrit son patch. Ce que change le patch de chaque mod
  externe, et comment fusionner une nouvelle version amont, est dans [merge-notes/](merge-notes/README.md) (en anglais).
  Pour ajouter un mod, voir [Proposer un mod externe](#proposer-un-mod-externe).
- `VERSION` et `CHANGELOG*.md` sont écrits par chaque version.
- `home/data/calendar/today` est construit à partir du `today.swift` voisin par `python3 setup/calendar`, sur un Mac.
  Quand une pull request modifie cette source, le mainteneur y ajoute le nouveau fichier construit.
- `setup/patches/` est écrit par `configure.py --patch` et `setup/helpers.py`.
- `setup/allowed_signers` contient les clés des versions : jamais modifié par une pull request.
- Les utilitaires partagés présents dans un mod ou un patch sont des copies : les vérifications refusent celle qui
  diffère de `lib/`.

## Utilitaires partagés

Un mod ne peut pas en importer un autre : chacun contient donc une copie des utilitaires qu'il emploie. L'original est
dans `lib/`, et `lib/manifest.json` liste les mods qui le reçoivent.

1. Modifier `lib/<utilitaire>.js`, jamais une copie : l'étape suivante écrase les copies. Une modification déjà faite
   dans une copie est d'abord à reporter dans `lib/`. `@MOD@` y tient la place du nom du mod : le garder.
2. Lancer `python3 setup/helpers.py`. Il écrit chaque copie, dans `home/mods/` et dans les patchs des mods externes,
   sans réseau. Un `configure.py --dev` en cours les apporte ensuite dans Herdr.
3. Lancer `python3 setup/checks`, puis mettre `lib/` et les copies dans le même commit.

Pour donner un utilitaire à un mod de plus, ajouter l'identifiant du mod dans `lib/manifest.json`, puis faire l'étape 2.
`python3 setup/helpers.py --check` n'écrit rien et nomme chaque copie qui diffère, qui manque ou qui n'est pas listée.

## Proposer un mod externe

Un mod ajouté à la main dans un dossier Herdr ne fait pas partie du setup, qui ne le met jamais à jour. Une pull request
peut le proposer : une fois intégré, chaque installation peut l'avoir, et ses nouvelles versions arrivent avec celles du
setup. Une issue avec l'adresse du mod suffit pour demander d'abord s'il convient.

Ce qui est demandé :

- **Une origine publique et une licence qui le permet** : un dépôt git public, clonable sans compte, avec une licence
  qui autorise à modifier et à redistribuer le mod.
- **Pas de données personnelles**, ni rien qui en envoie ailleurs.
- **Les deux langues** : chaque texte affiché par le mod en français et en anglais.
- **Les vérifications** des [règles pour une modification](#règles-pour-une-modification).

Les fichiers du mod restent dans leur dépôt. Ce qui change ici :

| Fichier | Ce qu'il faut ajouter |
|---------|-----------------------|
| `home/upstream.json` | Sous `mods`, l'identifiant du mod : `repo` (l'adresse https), `cache` (le nom de sa copie dans `~/.cache/herdr-upstream`), `path` (le dossier du mod dans le dépôt) et `base` (le commit complet à installer) |
| `setup/mods.json` | Sous `optional` : `id`, `label` et `desc` en français, `label_en` et `desc_en`, `blocks` (`[]` : Herdr place le mod d'après son propre `mod.json`), puis si besoin `os` (les systèmes où il fonctionne) et `needs` (les commandes dont il ne peut pas se passer, `[["gh"]]`) |
| `setup/patches/<mod>.patch` | Seulement quand le setup doit modifier le mod (la seconde langue, les couleurs du thème). Écrit par `--patch`, comme pour les autres mods externes |
| `merge-notes/<mod>.md` | Avec un patch : ce qu'il change, et ce qu'une nouvelle version du mod ne doit pas défaire (en anglais) |
| `docs/<mod>.md`, `docs/<mod>.fr.md` | Sa page, avec une ligne dans les listes de mods optionnels de `README` et de `docs/README`, dans les deux langues |
| `THIRD_PARTY.md` | Son origine, sa licence et son copyright |

Pour l'essayer, une fois les deux premiers fichiers écrits : `--dev`, puis `--add <mod>`, comme dans
[D'un clone à une pull request](#dun-clone-à-une-pull-request).

## Règles pour une modification

- **Design** : tout ce qu'un mod affiche suit [`home/DESIGN.md`](home/DESIGN.md) (jetons du thème, icônes Lucide, pas
  d'emoji, états, formulations).
- **Les deux langues** : chaque texte affiché par un mod est dans ses `i18n/en.json` et `i18n/fr.json` (mêmes clés) ;
  les messages de l'installeur dans `setup/i18n/`. Le français reste neutre (jamais de « tu »), l'anglais évite
  « you » / « your » dans l'interface. « Volchan's Herd » ne se traduit pas.
- **La documentation dans la même modification** : ce qui change une fonctionnalité, un libellé, un réglage ou une
  étape d'installation met à jour la documentation en français et en anglais. Les captures d'écran n'utilisent que
  des données fictives, voir [Captures d'écran](#captures-décran).
- **Vérifier** :
  - `python3 setup/checks` passe (Windows : `python`). Cette seule commande lance toutes les vérifications, en une
    minute environ : celles des mods, des utilitaires partagés, des scripts et de l'installeur. Elle continue après un
    échec et dit ce que cette machine ne peut pas vérifier : sans node, les vérifications propres aux mods ; sans
    Herdr, le chargement de chaque mod ; sans TypeScript, les types ; sans réseau, les mods externes. GitHub lance la
    même commande sur les trois systèmes ;
  - après une modification de l'installeur, `python3 setup/e2e.py` passe aussi : une vraie installation, sa mise à jour
    et sa désinstallation dans un dossier jetable, rien d'autre n'est écrit (il faut le réseau, git 2.34 ou plus récent
    et node) ;
  - essayer dans Herdr, sur chaque système concerné quand c'est possible, et nommer dans la pull request ceux qui
    manquent.
- **Pas de données personnelles** : ni vrais noms, ni adresses e-mail, chemins personnels, noms de machines, jetons ou
  adresses d'agenda, dans le code, la documentation, les captures ou les messages de commit.
- **Commits** : [Conventional Commits](https://www.conventionalcommits.org) en anglais, sans gitmoji
  (`fix(calendar-day): keep the last events when offline`).
- **Titre de la pull request** : écrit comme un commit, car il devient le message du commit fusionné.
- **Branche** : de préférence `<type>/<sujet>`, avec le type des commits (`fix/unreadable-cache`). Une pull request n'est
  jamais refusée pour le nom de sa branche.

## Captures d'écran

Les images de `docs/images` ne viennent jamais d'un vrai Herdr : `showcase/docs/herdr-doc-shots` en lance un jetable
depuis le clone, rempli de données fictives, et les capture. [Son README](showcase/docs/README.md) (en anglais) explique
comment en refaire une ou en ajouter une.

- Avec un Mac : ne refaire que les images que la modification rend fausses, et regarder chacune avant le commit.
- Sans Mac : indiquer dans la pull request les images qui ne correspondent plus, le mainteneur les refait.
- `showcase/docs/herdr-doc-shots check` (macOS, Linux) indique l'image qui n'a pas d'entrée, et la modification de la
  démo qui ne s'applique plus à un mod changé.

## Pour le mainteneur

- `python3 setup/release <canal>`, sur un `main` à jour, montre le numéro et le contenu de la prochaine version, et ne
  publie rien. Avec `-m "<notes en français>" -e "<notes en anglais>" --publish`, il lance les vérifications, signe le
  tag, l'envoie et crée la version sur GitHub. Elle est proposée aux installations du canal en quelques minutes, sans
  retour possible.
- `setup/allowed_signers` a une clé par ligne, celle de secours comprise. Une version nomme une clé avant la première
  version que celle-ci signe ; le texte en tête de `setup/release` dit le reste, et le script refuse ce que les
  installations refuseraient.
- `tested_herdr` (`setup/mods.json`) est la version de Herdr avec laquelle le setup est testé : le mainteneur la relève
  avant une version, une fois le setup vérifié sur un Herdr plus récent. Au-delà, l'installation, `--doctor` et
  Volchan's Herd ne font qu'avertir.
