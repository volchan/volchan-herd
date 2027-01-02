# Volchan's Herd

[English](README.md)

[![Licence : MIT](https://img.shields.io/badge/licence-MIT-blue.svg)](LICENSE)
![macOS · Linux · Windows](https://img.shields.io/badge/plateforme-macOS%20%C2%B7%20Linux%20%C2%B7%20Windows-lightgrey.svg)

Un setup complet pour [Herdr](https://herdr.dev), l'application de bureau pour les terminaux et les agents de
code : la disposition **islands** (fond en verre, panneaux latéraux, îlots arrondis), un thème, des réglages et un
ensemble de mods pour git, les pull requests, les agendas, les machines, les conteneurs et plus encore. Il fonctionne
sur macOS (Apple silicon), Linux (x86_64, arm64) et Windows (x86_64), en anglais ou en français.

![Volchan's Herd : tout le setup](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/setup.png)

- [Ce que contient le setup](#ce-que-contient-le-setup)
- [Installation](#installation)
- [Premier lancement, la fenêtre Volchan's Herd](#premier-lancement-la-fenêtre-volchans-herd)
- [Mises à jour](#mises-à-jour)
- [Désinstallation](#désinstallation)
- [Sauvegardes et fichiers personnels](#sauvegardes-et-fichiers-personnels)
- [Plusieurs comptes Claude Code](#plusieurs-comptes-claude-code)
- [Mods externes](#mods-externes)
- [Ligne de commande](#ligne-de-commande)
- [Dépannage](#dépannage)
- [Versions](#versions)
- [Contribuer](#contribuer)
- [Sécurité](#sécurité)
- [Licence](#licence)
- [Documentation des mods](docs/README.fr.md)
- [Raccourcis clavier et commandes](docs/shortcuts.fr.md)

## Ce que contient le setup

**Toujours installés (la base)**

| Mod | Ce qu'il fait | Système | Prérequis |
|-----|---|---|---|
| [Volchan's Herd](docs/volchan-herd.fr.md) | L'accueil du setup : mods optionnels, agents, règles par dossier (navigateur et compte Claude Code), apparence, mises à jour, langue, machines, sauvegarde et désinstallation | Tous | |
| [Agents en attente](docs/agents-window.fr.md) | Les agents de toutes les machines dans une fenêtre, ceux qui attendent en tête : lire ce que demande Claude Code, l'autoriser ou le refuser | Tous (réponses : macOS et Linux) | Node.js, pour répondre |
| [Relectures](docs/reviews.fr.md) | Les relectures Plannotator en attente sur chaque machine, dans un bouton du rail, avec une marque violette sur leur espace | Tous | Plannotator |
| [Fond d'écran](docs/wallpaper.fr.md) | L'image de fond de la fenêtre, son ajustement et l'opacité des îlots | Tous | |
| [Islands](docs/islands.fr.md) | L'apparence en îlots : barre latérale, rail, onglets, espaces, liste des agents, panes, menus, notifications | Tous | git, pour l'onglet Modifications |
| [Nettoyage des branches](docs/branch-cleanup.fr.md) | Depuis le menu de l'espace : supprimer les branches fusionnées d'un dépôt, celles disparues du dépôt distant et les vieux worktrees, ce qui est sûr coché d'office | Tous | git |
| [Visionneuse de fichiers](docs/file-viewer.fr.md) | Code, Markdown et images dans un pane à côté du terminal | Tous | |
| [Conteneurs](docs/containers.fr.md) | Conteneurs, images, volumes, réseaux et moteur, dans une fenêtre (bouton du rail) | Tous | Docker sur la machine de l'espace (OrbStack, Docker Desktop ou Docker Engine) |

**Optionnels, proposés dans la fenêtre Volchan's Herd**

| Mod | Ce qu'il fait | Système | Prérequis |
|-----|---|---|---|
| [Arborescence de fichiers](docs/filetree.fr.md) | Panneau Fichiers : arbre, état git, recherche, copies vers les autres machines et depuis elles | Tous | |
| [Graphe git](docs/git-graph.fr.md) | Panneau Git : historique en graphe, branches | Tous | git |
| [Stats machine](docs/stats-panel.fr.md) | CPU, mémoire et disque dans la barre latérale | Tous | |
| [Barre de session Claude Code](docs/session-bar.fr.md) | Modèle, contexte et quotas 5h / 7j sous le terminal | Tous | Claude Code, git |
| [Pull requests](docs/pull-requests.fr.md) | Les pull requests personnelles et celles qui attendent une relecture | Tous | `gh` ou `az`, connecté |
| [Projet GitHub](docs/gh-project.fr.md) | Le tableau GitHub Project du dépôt actif | Tous | `gh`, connecté |
| [Contrôles DevPod](docs/devpod-controls.fr.md) | Démarrer, arrêter et reconstruire des workspaces DevPod | macOS | L'application DevPod et sa commande `devpod` |
| [Ports redirigés](docs/port-forward.fr.md) | Ports des machines distantes, redirigés vers cette machine | Tous | `ssh` avec connexion par clé |
| [Calendrier du jour](docs/calendar-day.fr.md) | Événements du jour, avec un résumé du matin | Tous | Calendrier de macOS, Outlook classique sur Windows, ou une adresse iCal |
| [Saisie des temps Atiméüs](docs/timesheet.fr.md) | Feuille de temps mensuelle pour Atiméüs, remplie avec Claude | macOS | Claude Code et son connecteur Atimeus |
| [Titres automatiques](docs/auto-title.fr.md) | Titres d'onglets écrits d'après la tâche de l'agent | Tous | Son programme, installé depuis sa fenêtre contextuelle |
| [Revive](docs/revive.fr.md) | Rouvre les sessions d'agents après un redémarrage ; instantanés, dérivations, messages de redémarrage | Tous | Node.js 22 ou plus récent |

**Tous** : macOS, Linux et Windows.

## Installation

Il faut git et une connexion réseau, aucun compte GitHub. L'installeur ajoute le reste : Python, Herdr, la police.

Sur Linux, l'installeur est vérifié chaque semaine sur Debian stable, Fedora, Arch et openSUSE Tumbleweed, sans écran. Les
contrôles du setup tournent aussi sur Ubuntu 24.04. Les distributions qui en dérivent devraient convenir, avec Python 3.9 et
git 2.34 ou plus récents. Alpine ne convient pas : Herdr n'existe pas pour musl, sa bibliothèque C.

**macOS / Linux**

```sh
git clone https://github.com/volchan/volchan-herd.git ~/volchan-herd
~/volchan-herd/install.sh
```

**Windows** (PowerShell)

```powershell
git clone https://github.com/volchan/volchan-herd.git $HOME\volchan-herd; powershell -ExecutionPolicy Bypass -File $HOME\volchan-herd\install.ps1
```

La commande installe Herdr s'il manque, puis la base du setup. Les mods optionnels se choisissent ensuite dans Herdr. Garder
le clone : les mises à jour passent par lui. La config Herdr d'avant est sauvegardée ; Volchan's Herd › Général ›
**Désinstaller** la remet.

Prérequis, langue, chaque étape, la garde du core sur Windows et l'installation par un agent de code :
[docs/install.fr.md](docs/install.fr.md).

## Premier lancement, la fenêtre Volchan's Herd

![L'accueil de Volchan's Herd](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/volchan-herd-welcome.png)

Au premier lancement de Herdr après l'installation, cette fenêtre s'ouvre une fois. Elle montre ce qui est déjà en place
et les mods optionnels que cette machine peut faire tourner, les recommandés cochés. **Installer N mods** les installe sans
redémarrage ; **Plus tard** ferme, et ils restent disponibles. L'icône de paquet en bas du rail rouvre la fenêtre : mods,
agents, navigateur et compte Claude Code par dossier, apparence, mises à jour, désinstallation.
Voir [la fenêtre Volchan's Herd](docs/volchan-herd.fr.md).
Tous les raccourcis, sur chaque système : [Raccourcis clavier et commandes](docs/shortcuts.fr.md).

## Mises à jour

Chaque copie installée interroge ce dépôt toutes les 10 minutes. Quand une nouvelle version sort, Herdr affiche une
notification et un nombre sur le bouton Volchan's Herd du rail. Sa section
[Mises à jour](docs/volchan-herd.fr.md#mises-à-jour) montre ce qui a changé (dans la langue du setup) et propose
**Mettre à jour vers {version}**, qui s'applique sans redémarrer Herdr. Les mods écartés le restent ; les mods
recommandés nouveaux avec la version sont cochés et installés avec la mise à jour.

Un setup suit le canal **stable** tant qu'aucun autre n'est choisi. Pour recevoir les versions plus tôt, choisir un
autre [canal](docs/install.fr.md#canaux) dans la même section, ou lancer `python3 setup/configure.py --channel beta`.

Chaque version est signée : une mise à jour qui échoue à la [vérification](SECURITY.fr.md#comment-les-versions-sont-protégées)
est refusée, et l'installation reste telle qu'elle était.

La vérification tourne en arrière-plan, sans question.

À la main : `python3 setup/configure.py --check`, puis `--update` (Windows : `python`).

## Désinstallation

Dans la fenêtre Volchan's Herd, section **Général**, cliquer sur **Désinstaller**.
Après confirmation, le setup :

1. remet en place le dossier Herdr d'avant le setup (`~/.config/herdr-app.backup-before-volchan-herd`) ; sans
   cette sauvegarde, Herdr repart de ses réglages d'origine,
2. garde le dossier actuel à côté, dans `~/.config/herdr-app.removed-<date>` : rien n'est supprimé,
3. retire ce que le setup avait ajouté, et rien d'autre : dans chaque compte Claude Code où il est allé, ses hooks, ses
   valeurs d'environnement (celles qu'elles remplaçaient reviennent), le plugin de la barre de session, la ligne
   Plannotator du `CLAUDE.md` si elle n'a pas été modifiée, et sa copie `settings.json.bak-herdr-open` ; la ligne des
   [règles par dossier](docs/claude-accounts.fr.md#compte-par-dossier) dans les profils shell ; sur Windows, les tâches de la garde du core (une
   demande d'autorisation). Ce qui a été modifié autour reste,
4. redémarre Herdr, sur la disposition d'avant.

Un onglet terminal, **Désinstallation**, montre chaque étape, puis le résultat. Il reste après le redémarrage, jusqu'à ce
qu'Entrée le ferme. S'il reste quelque chose (un fichier qu'un programme utilise, un disque plein), il dit quoi faire, et
Entrée réessaie. Ctrl+C est toujours sans risque : une nouvelle désinstallation termine le travail.

À la main : `python3 setup/configure.py --uninstall --restart`.
Ce qu'un programme utilise (sur Windows, un fichier ouvert ou le dossier d'un terminal) reste, et
`uninstall-left.json`, dans le dossier `removed-<date>`, en donne la liste. Fermer ce programme, puis lancer
`python setup/configure.py --uninstall` : la désinstallation se termine.
Pour revenir au setup, relancer la commande d'installation.

## Sauvegardes et fichiers personnels

- Avant la première installation, le dossier Herdr est copié dans `~/.config/herdr-app.backup-before-volchan-herd`.
  Cette copie est conservée définitivement : c'est elle que la désinstallation remet en place.
- Chaque installation ou mise à jour ultérieure crée `~/.config/herdr-app.backup-<date>` ; les 5 dernières sont
  conservées. Plusieurs mods installés d'un coup ne font qu'une seule copie.
- Les fichiers personnels survivent aux mises à jour : réglages des mods (`mods/*/config.json`), `data/`, état des
  mods, et le fond d'écran (le choix dans la disposition et son image dans `backgrounds/`). Les modifications locales
  faites sur les fichiers du setup sont fusionnées avec la nouvelle version.
- Une mise à jour ne déplace jamais un bloc déjà en place : la place de chacun, leur ordre et leur taille restent. Elle ajoute
  seulement les blocs des mods nouvellement installés, après leur voisin dans la disposition du setup, retire ceux
  des mods enlevés, et suit sur place un mod renommé. Un bloc retiré de la disposition ne revient pas.
- Un fichier que la nouvelle version ne fournit plus est retiré s'il est resté tel que livré (`setup.json` liste les
  fichiers installés) ; un fichier modifié ici reste, et la mise à jour le signale.
- `keys.json` (les raccourcis) est remplacé par celui de la nouvelle version tant qu'il est resté tel que livré. S'il a été
  modifié ici, il reste entier, et une mise à jour lancée dans un terminal nomme les raccourcis à ajouter.
- `AGENTS.local.md` (les notes que chaque agent lit) et `CLAUDE.md` sont installés s'ils manquent, et mis à jour tant
  qu'ils sont restés tels que livrés. Une fois modifiés ici, ils ne sont jamais remplacés.

## Plusieurs comptes Claude Code

Le setup trouve les comptes Claude Code de la machine (`~/.claude`, `~/.claude-*`, ceux que désigne
`CLAUDE_CONFIG_DIR`) et met ses réglages dans chacun. Volchan's Herd peut donner un compte à des dossiers : un agent
lancé là tourne dessus. Détection des comptes, fichiers shell écrits et limites :
[Plusieurs comptes Claude Code](docs/claude-accounts.fr.md).

## Mods externes

Certains mods viennent d'autres projets : filetree, file-icons, session-bar, git-graph, auto-title, revive et les mods
islands (liste et commits dans `home/upstream.json`). Ils ne sont pas copiés dans ce dépôt : l'installeur télécharge
chacun depuis son dépôt d'origine au commit enregistré, le garde dans `~/.cache/herdr-upstream`, puis applique les
modifications du setup (`setup/patches/`). Ce que le setup change dans chacun est décrit dans sa documentation. La
disposition par défaut est un fichier de ce dépôt, `home/layouts/islands.json`, tiré au départ de celle d'islands
([crédits](THIRD_PARTY.md)).

Leurs nouvelles versions arrivent avec les [mises à jour](#mises-à-jour) du setup, déjà fusionnées avec ces modifications.
Un mod ajouté à la main ne fait pas partie du setup : aucune mise à jour n'y touche, c'est à la personne qui l'a ajouté
de le mettre à jour.

## Ligne de commande

À lancer depuis le clone (`python` sur Windows).

| Commande | Ce qu'elle fait |
|----------|-----------------|
| `install.sh` / `install.ps1` | Première installation, ou réinstallation des mêmes mods |
| `python3 setup/configure.py --list` | Lister les mods optionnels et leurs identifiants |
| `python3 setup/configure.py --add a,b` | Installer ces mods optionnels |
| `install.sh --like build-box.json` | Installer les mêmes mods optionnels qu'une autre machine, d'après son `setup.json` (voir [Installation](docs/install.fr.md#mêmes-mods-quune-autre-machine)) |
| `python3 setup/configure.py --remove a,b` | Retirer ces mods optionnels (leurs réglages sont gardés, pour une réinstallation) |
| `python3 setup/configure.py --agents claude,codex --main claude` | Choisir les agents avec lesquels le setup travaille |
| `… --claude-accounts ~/.claude,~/.claude-work` | Avec `--agents` : les comptes Claude Code dans lesquels le setup va (voir [Plusieurs comptes Claude Code](docs/claude-accounts.fr.md)) |
| `python3 setup/configure.py --claude-on ~/.claude-acme` | Ajouter les réglages du setup à ces comptes Claude Code (Règles par dossier le lance pour un compte donné à un dossier) |
| `python3 setup/configure.py --check` | Chercher une version plus récente (JSON) |
| `python3 setup/configure.py --notes` | Afficher les notes de la version installée et de celles d'avant, sans réseau (JSON) |
| `python3 setup/configure.py --update` | Mettre à jour, en gardant les mods installés et les choix précédents |
| `python3 setup/configure.py --channel beta` | Suivre un autre [canal](docs/install.fr.md#canaux) : `alpha`, `beta`, `rc` ou `stable` |
| `python3 setup/configure.py --doctor` | Afficher ce qui est installé et ce dont chaque mod a encore besoin (JSON) |
| `python3 setup/configure.py --uninstall [--restart]` | Revenir au dossier Herdr d'avant le setup |

Autres options : `--lang en|fr`, `--no-font`, `--home <dir>` (par défaut `$HERDR_APP_HOME` ou `~/.config/herdr-app`).
Une installation dans un autre dossier, pour un essai, laisse tels quels les réglages de Claude Code, les profils shell et
les tâches d'ouverture de session de Windows, et le dit. De même pour un dossier `$HERDR_APP_HOME` où Herdr n'a
jamais tourné, quand il a déjà tourné depuis le dossier par défaut.
`--all` (installation) ajoute tous les mods optionnels que cette machine fait tourner et dont elle a les prérequis, sauf
timesheet (seulement sur demande). Une option inconnue s'arrête avec un message avant de modifier quoi que ce soit.

## Dépannage

Mises à jour et mods optionnels refusés ou arrêtés : [docs/install.fr.md](docs/install.fr.md#dépannage).

- **L'installeur s'arrête sur une étape pour une personne** (un mot de passe, une fenêtre système) : il dit
  laquelle, puis la commande à relancer. Lancé par un agent ou un script (sortie qui n'est pas un terminal), la même
  étape arrive sur une dernière ligne qui commence par `ACTION:`.
- **Windows, la barre de session Claude Code reste vide** : le plugin d'origine `session-bar@herdr-mods` écrit dans
  `C:\c\Users\<nom>\…`. Le setup installe une copie corrigée, `session-bar@herdr-setup`. Si le plugin d'origine a été
  installé à la main, lancer `claude plugin uninstall session-bar@herdr-mods`. Donner à `claude` des chemins Windows avec
  `/`, pas `\`.
- **Windows, après un redémarrage, Herdr indique que le core existe mais « cannot access its pipe »** : Herdr sur
  une autre machine a démarré le core en SSH avant l'ouverture de session. Sans la garde du core (autorisation
  refusée à l'installation) : lancer `hc server stop` dans un terminal administrateur, puis **Retry** dans Herdr. Pour
  ajouter la garde, relancer l'installeur et accepter la demande. Avec la garde, ce qu'elle a fait est dans
  `%LOCALAPPDATA%\herdr-core\guard.log`.
- **macOS, `gh`, les commits signés ou les clés SSH échouent dans les terminaux de Herdr, et marchent dans le Terminal
  d'Apple** : le core de Herdr a été démarré hors de la session du Mac, le plus souvent par Herdr sur une autre machine,
  en SSH, avant que Herdr soit ouvert ici après un redémarrage. Ses terminaux n'atteignent alors ni le trousseau ni
  l'agent SSH, et ouvrir Herdr ne répare rien.
  - Pour le voir : `hc exec -- launchctl managername` répond `Background` au lieu de `Aqua`. Une notification le signale
    aussi.
  - Pour réparer : lancer `hc server restart --fresh` dans le Terminal d'Apple, pas dans Herdr. Selon la documentation de
    Herdr, la commande garde les programmes en marche. Les terminaux déjà ouverts restent tels quels
    jusqu'à leur fermeture : vérifier dans un nouveau, où `launchctl managername` doit répondre `Aqua`. Sinon,
    `hc server stop && hc server start` dans le Terminal d'Apple est la réparation signalée comme efficace, mais elle
    arrête tous les programmes en marche dans les terminaux de Herdr.
  - Pour que cela arrive moins souvent : ajouter Herdr aux éléments d'ouverture du Mac (Réglages Système › Général ›
    Ouverture), pour qu'il démarre juste après l'ouverture de session. Une machine qui se connecte avant démarre quand
    même le core la première.
  - Un programme qui trouve le trousseau verrouillé peut garder sa connexion dans un fichier en clair à la place.
  - Sources : le [ticket 104 de herdr-core](https://github.com/herdrdev/herdr-core/issues/104) et la
    documentation de Herdr. De tout cela, seul `hc server stop && hc server start` a été essayé ici, sur un Mac :
    il a marché.
- **`~/.local/bin` absent du PATH** (macOS, Linux) : l'installeur le signale ; l'ajouter au profil du shell. Sur
  Windows, ouvrir un nouveau terminal après l'installation.
- **Herdr s'ouvre sans la disposition islands** : la choisir avec **Cmd+Maj+L** (**Ctrl+Maj+L** sur Windows et Linux) ;
  voir [Islands](docs/islands.fr.md#où-la-trouver).
- **Le bloc d'un mod installé n'apparaît pas** : voir [Islands › Dépannage](docs/islands.fr.md#dépannage).
- **L'accueil a été fermé** : il ne revient pas de lui-même, l'icône de paquet en bas du rail ouvre la fenêtre ; voir
  [Où la trouver](docs/volchan-herd.fr.md#où-la-trouver).
- **Le dossier du setup a été déplacé ou supprimé** : Volchan's Herd donne la commande qui le remet ; voir
  [son dépannage](docs/volchan-herd.fr.md#dépannage).

## Versions

Les versions sont numérotées `1.0.0`, `1.1.0` et au-delà ; une préversion se lit `1.1.0-beta.1`. Les versions
numérotées par date (`2026.…`) précèdent `1.0.0` : passer à la `1.0.0` ne demande rien de particulier, et
aucun retour à une version datée n'est possible.

Chaque version a un tag `v…` signé et une [release GitHub](https://github.com/volchan/volchan-herd/releases) avec ses notes. Un clone installé les liste
aussi dans [CHANGELOG.fr.md](CHANGELOG.fr.md) ([anglais](CHANGELOG.md)). Une mise à jour laisse le clone sur le tag de
la version, hors de toute branche. Pour revenir à une version, la choisir dans
[Volchan's Herd › Mises à jour](docs/volchan-herd.fr.md#revenir-à-une-version), ou lancer
`python3 setup/configure.py --update --to <version>` dans le clone : sa signature est d'abord vérifiée. Pour retrouver
la dernière version : `python3 setup/configure.py --update`.

## Contribuer

Signalements de bugs, idées et pull requests sont les bienvenus, en français ou en anglais : voir
[CONTRIBUTING.fr.md](https://github.com/volchan/volchan-herd/blob/main/CONTRIBUTING.fr.md) et le [code de conduite](https://github.com/volchan/volchan-herd/blob/main/CODE_OF_CONDUCT.md). Les questions vont dans les
[Discussions](https://github.com/volchan/volchan-herd/discussions). Une fois relue, une pull request est fusionnée dans `main`, et arrive dans
les installations avec une version signée suivante.

## Sécurité

Signaler les vulnérabilités en privé, jamais dans une issue publique : voir [SECURITY.fr.md](SECURITY.fr.md).

## Licence

[MIT](LICENSE) pour le contenu propre à ce dépôt. Les mods externes, les icônes et les polices gardent leur propre
licence : voir [THIRD_PARTY.md](THIRD_PARTY.md).
