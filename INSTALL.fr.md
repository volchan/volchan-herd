# Installer Volchan's Herd (procédure pour un agent)

[English](INSTALL.md)

But : installer Volchan's Herd, le setup Herdr de ce dépôt, sur la machine de la personne, sans question interactive.
[docs/install.fr.md](docs/install.fr.md) décrit ce que fait l'installeur ; cette page est ce qu'un agent lance et vérifie.

`<install>` désigne `./install.sh` (macOS, Linux) ou `powershell -ExecutionPolicy Bypass -File .\install.ps1` (Windows).
`<configure>` désigne `python3 setup/configure.py` (`python` sur Windows).

Les lancer hors d'un terminal interactif (sortie capturée, comme le font les agents) : aucune question n'est alors posée,
et une étape pour une personne est une ligne `ACTION:`.

## Codes de sortie

| Code | Sens | Quoi faire |
|------|------|------------|
| 0 | Terminé | Continuer |
| 2 | Il faut d'abord faire quelque chose, dit sur une dernière ligne qui commence par `ACTION:` | Le faire si cela ne demande ni mot de passe ni fenêtre système, sinon transmettre exactement cette action et attendre qu'elle soit faite ; puis relancer la même commande |
| 1 | Échec | Corriger si c'est à portée (réseau, droits sur un dossier), sinon rapporter le message tel quel |

Toujours donner à l'installation `--lang fr` ou `--lang en`, la langue dans laquelle la personne écrit : sans l'option,
elle prend celle du système, ou demande « Langue / Language » et attend dans un terminal interactif.

## 1. Le dépôt

S'il n'est pas encore cloné : `git clone https://github.com/volchan/volchan-herd.git ~/volchan-herd` (dans PowerShell,
`$HOME\volchan-herd` ; public, aucun compte GitHub nécessaire). Sans git : `winget install Git.Git` sur Windows, le
gestionnaire de paquets sur Linux ; sur macOS, la personne accepte les Command Line Tools d'Apple
(`xcode-select --install`). Travailler depuis la racine du clone et le garder : les mises à jour passent par lui. Ne pas
le modifier à la main.

## 2. État de départ

`<install> --doctor --lang fr` affiche du JSON : les outils trouvés (`git`, `herdr-app`, `hc`, `gh`, `az`, `devpod`,
`ssh`, `claude`, `node`, dont les règles de navigateur ont besoin), la police, la version installée (`installed_version`,
null avant la première installation) et, pour chaque mod optionnel, `supported` et `missing`.

- `ok` faux et `problems` vide : il manque git, Herdr ou `hc`. Continuer : l'étape 3 les installe.
- `problems` non vide : il dit ce qui bloque (Python ou Herdr trop ancien, voir les
  [prérequis](docs/install.fr.md#4-ce-que-fait-linstalleur)). Le régler d'abord ; Herdr est mis à jour par la personne.
- `herdr_untested` vrai : Herdr est plus récent que la version avec laquelle le setup est testé (`tested_herdr`). Rien n'est
  bloqué, continuer.
- Code 2 parce qu'il manque Python (ou git, sur Windows) : rien à transmettre, l'étape 3 les installe. Seul un Python
  antérieur à 3.9 sur macOS ou Linux est à remplacer d'abord.

## 3. Installer la base

Sur un PC Windows avec un serveur SSH, prévenir d'abord la personne que Windows demandera une fois une autorisation, pour
la [garde du core](docs/install.fr.md#garde-du-core-sur-windows) ; refusée, l'installation continue sans elle.
`<install> --lang fr` installe la base du setup, sans mod optionnel
([chaque étape](docs/install.fr.md#4-ce-que-fait-linstalleur) ; le réseau est nécessaire, et hors ligne il s'arrête sans
rien modifier). Indiquer ensuite à la personne où est la config d'avant :
`~/.config/herdr-app.backup-before-volchan-herd` (`.backup-avant-setup` pour les installations plus anciennes), jamais
supprimée ([sauvegardes](README.fr.md#sauvegardes-et-fichiers-personnels)).

Pour reprendre les mods d'une autre machine de la personne : [`--like`](docs/install.fr.md#mêmes-mods-quune-autre-machine).

Un clone tout juste créé installe la dernière version stable. N'ajouter `--channel alpha`, `beta` ou `rc` que si la
personne le demande ([canaux](docs/install.fr.md#canaux)).

## 4. Les mods optionnels

Herdr les propose après l'installation : ne pas les installer d'office. Si la personne en demande :

1. `<install> --list` donne les identifiants, `--doctor` ce qui manque à chaque mod.
2. `<configure> --add <ids séparés par des virgules>` les installe ; `<configure> --remove <ids>` les retire, réglages
   gardés.

À la première installation, `<install> --mods <ids>` ou `--all` fonctionnent aussi (`--all` laisse de côté timesheet et
les mods dont un prérequis manque).

## 5. Vérifier

Le PATH d'une session ouverte avant l'installation n'a pas les nouvelles commandes. Dans la même commande, d'abord :

- macOS, Linux : `export PATH="$HOME/.local/bin:$PATH"`
- PowerShell : `$env:Path = [Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [Environment]::GetEnvironmentVariable("Path", "User")`

Ensuite :

1. `<install> --doctor` : `ok` vrai, `installed_version` égal à `repo_version`, les mods ajoutés `installed`.
2. Pour chaque mod installé : `herdr-app check ~/.config/herdr-app/mods/<id>` répond `check passed` (sur Linux sans
   bureau, `herdr-app` ne démarre pas : sauter cette étape et le signaler).
3. Herdr ouvert : `herdr-app status` montre `"layout": "islands"` et `"errors": []`. Autre disposition :
   `herdr-app do layout.switch '{"name":"islands"}'` (`'{\"name\":\"islands\"}'` dans Windows PowerShell 5.1). Herdr
   fermé : demander à la personne de l'ouvrir.

## 6. Ce qui reste à la personne

- Ouvrir Herdr : la [fenêtre Volchan's Herd](docs/volchan-herd.fr.md#accueil) s'ouvre une fois, pour choisir les mods.
  Son **Aperçu** liste ensuite ce qui reste sous **À faire**.
- pull-requests : `gh auth login` (GitHub), ou `az login` (Azure DevOps, après
  `az extension add --name azure-devops`, que l'agent peut lancer).
- gh-project : `gh auth login -h github.com -s read:project`.
- timesheet : suivre [sa procédure](home/mods/timesheet/INSTALL.md) (le connecteur Atimeus dans Claude).
- calendar-day : autoriser l'accès au Calendrier quand macOS le demande ; sans Calendrier de macOS ni Outlook classique,
  donner une [adresse iCal](docs/calendar-day.fr.md#obtenir-une-adresse-ical).
- auto-title : ouvrir sa fenêtre contextuelle (**Cmd+Alt+T**, **Ctrl+Maj+A** sur Windows et Linux) et cliquer sur
  **Installer** : le programme qui nomme les onglets est à part.
- revive : Node.js 22 ou plus récent (`--doctor` trouve `node`, pas sa version), puis **Installer** dans
  [ses réglages](docs/volchan-herd.fr.md#revive).
- session-bar : relancer les sessions Claude Code ouvertes. Si l'installeur a signalé un échec du plugin :
  `claude plugin marketplace add <clone>/claude-plugins` (sur Windows avec des `/` :
  `C:/Users/<nom>/volchan-herd/claude-plugins`), puis `claude plugin install session-bar@herdr-setup`. Windows :
  désinstaller `session-bar@herdr-mods` s'il est présent ([pourquoi](README.fr.md#dépannage)).
- `~/.local/bin` dans le PATH si l'installeur l'a signalé (macOS, Linux) ; un nouveau terminal sur Windows.

## Mises à jour

Herdr les propose de lui-même ([Mises à jour](README.fr.md#mises-à-jour)). À la main : `<configure> --check`, puis
`<configure> --update`, qui garde les mods installés et les réponses données. Mise à jour refusée ou arrêtée :
[dépannage](docs/install.fr.md#dépannage).
