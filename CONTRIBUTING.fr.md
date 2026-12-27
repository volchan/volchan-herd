# Contribuer à Volchan's Herd

[English](CONTRIBUTING.md)

Signalements de bugs, idées, corrections de la documentation et pull requests sont les bienvenus, **en français ou en
anglais**.

- **Questions et idées à discuter** : [Discussions](../../discussions).
- **Bugs et demandes de fonctionnalité ou de mod** : [Issues](../../issues/new/choose), avec les formulaires prévus.
- **Problèmes de sécurité** : jamais dans une issue publique ; voir [SECURITY.fr.md](SECURITY.fr.md).
- Chaque participation suit le [code de conduite](CODE_OF_CONDUCT.md).

## Comment une pull request est intégrée

1. Les contrôles tournent sur macOS, Linux et Windows. Ils doivent tous passer.
2. Le mainteneur relit la pull request ici.
3. Une fois prête, elle est fusionnée dans `main` en un seul commit, qui garde son auteur.
4. La version suivante la publie.

Les installations ne suivent jamais `main` : elles n'acceptent que des **versions signées**. Une modification fusionnée
n'arrive donc chez personne avant sa version.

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

Pas à la main :

- **Les mods externes** (filetree, file-icons, session-bar, git-graph, auto-title, revive, les mods islands-agents,
  islands-pane, islands-spaces, islands-tabs et islands-workspace-chrome, et le layout islands) ne sont pas stockés
  ici : ils sont téléchargés depuis leur origine (`home/upstream.json`) puis modifiés par `setup/patches/`. Corriger un
  problème dans le projet d'origine, ou ouvrir une issue ici quand il vient des modifications du setup. Pour en ajouter
  un, voir [Proposer un mod externe](#proposer-un-mod-externe).
- `VERSION` et `CHANGELOG*.md` sont écrits à chaque version.
- `home/data/calendar/today` est construit à partir du `today.swift` voisin par `python3 setup/calendar`, sur un Mac.
  Quand une pull request modifie cette source, le mainteneur y ajoute le nouveau fichier construit.
- `setup/patches/` est écrit par `configure.py --patch` et `setup/helpers.py`, décrits plus bas.
- `setup/allowed_signers` contient la clé des versions : jamais modifié par une pull request.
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

Les fichiers du mod restent dans leur dépôt. Ce qui change ici (le mainteneur reporte ces fichiers à la main dans la
source du setup) :

| Fichier | Ce qu'il faut ajouter |
|---------|-----------------------|
| `home/upstream.json` | Sous `mods`, l'identifiant du mod : `repo` (l'adresse https), `cache` (le nom de sa copie dans `~/.cache/herdr-upstream`), `path` (le dossier du mod dans le dépôt) et `base` (le commit complet à installer) |
| `setup/mods.json` | Sous `optional` : `id`, `label` et `desc` en français, `label_en` et `desc_en`, `blocks` (`[]` : Herdr place le mod d'après son propre `mod.json`), puis si besoin `os` (les systèmes où il fonctionne) et `needs` (les commandes dont il ne peut pas se passer, `[["gh"]]`) |
| `setup/patches/<mod>.patch` | Seulement quand le setup doit modifier le mod (la seconde langue, les couleurs du thème). Jamais à la main : une fois le mod installé comme ci-dessous, le modifier dans le dossier Herdr, puis lancer `python3 setup/configure.py --patch <mod>` |
| `docs/<mod>.md`, `docs/<mod>.fr.md` | Sa page, avec une ligne dans les listes de mods optionnels de `README` et de `docs/README`, dans les deux langues |
| `THIRD_PARTY.md` | Son origine, sa licence et son copyright |

Pour l'essayer, une fois les deux premiers fichiers écrits : sortir de `mods/` une copie ajoutée à la main, lancer
`python3 setup/configure.py --dev` depuis le clone, puis `python3 setup/configure.py --add <mod>` dans un autre terminal.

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
  - essayer dans Herdr, où `python3 setup/configure.py --dev` copie le clone à chaque enregistrement, sur chaque système
    concerné (macOS, Linux, Windows) quand c'est possible.
- **Pas de données personnelles** : ni vrais noms, ni adresses e-mail, chemins personnels, noms de machines, jetons ou
  adresses d'agenda, dans le code, la documentation, les captures ou les messages de commit.
- **Commits** : [Conventional Commits](https://www.conventionalcommits.org) en anglais, sans gitmoji
  (`fix(calendar-day): keep the last events when offline`).

## Captures d'écran

Les images de `docs/images` ne viennent jamais d'un vrai Herdr : `showcase/docs/herdr-doc-shots` en lance un jetable
depuis le clone, rempli de données fictives, et les capture. [Son README](showcase/docs/README.md) (en anglais) explique
comment en refaire une ou en ajouter une.

- Avec un Mac : ne refaire que les images que la modification rend fausses, et regarder chacune avant le commit.
- Sans Mac : indiquer dans la pull request les images qui ne correspondent plus, le mainteneur les refait.
- `showcase/docs/herdr-doc-shots check` (macOS, Linux) indique l'image qui n'a pas d'entrée, et la modification de la
  démo qui ne s'applique plus à un mod changé.

## Pour le mainteneur

- `tested_herdr` (`setup/mods.json`) est la version de Herdr avec laquelle le setup est testé : le mainteneur la relève
  avant une version, une fois le setup vérifié sur un Herdr plus récent. Au-delà, l'installation, `--doctor` et
  Volchan's Herd ne font qu'avertir.
