# Installer Volchan's Herd (procédure pour un agent)

[English](INSTALL.md)

But : installer Volchan's Herd, le setup Herdr de ce dépôt, sur la machine de la personne, sans question interactive.
[docs/install.fr.md](docs/install.fr.md) décrit ce que fait l'installeur ; cette page est ce qu'un agent lance et vérifie.

`<install>` désigne `./install.sh` (macOS, Linux) ou `powershell -ExecutionPolicy Bypass -File .\install.ps1` (Windows).
`<configure>` désigne `python3 setup/configure.py` (`python` sur Windows).

## Codes de sortie

| Code | Sens | Quoi faire |
|------|------|------------|
| 0 | Terminé | Continuer |
| 2 | Une personne doit d'abord agir (mot de passe, fenêtre système), dit sur une dernière ligne qui commence par `ACTION:` | Transmettre exactement cette action, attendre qu'elle soit faite, relancer la même commande |
| 1 | Échec | Corriger si c'est à portée (réseau, droits sur un dossier), sinon rapporter le message tel quel |

Toujours passer `--lang fr` ou `--lang en`, la langue dans laquelle la personne écrit : sans l'option, une installation
lancée depuis un terminal interactif demande « Langue / Language » et attend.

## 1. Le dépôt

S'il n'est pas encore cloné : `git clone https://github.com/volchan/volchan-herd.git ~/herdr-setup` (public, aucun compte
GitHub nécessaire). Travailler depuis la racine du clone et le garder : les mises à jour passent par lui. Ne pas le
modifier à la main.

## 2. État de départ

`<install> --doctor --lang fr` affiche du JSON : les outils trouvés (`git`, `herdr-app`, `hc`, `gh`, `az`, `devpod`,
`ssh`, `claude`), la police, la version installée (`installed_version`) et, pour chaque mod optionnel, `supported` et
`missing`. `ok` faux : `problems` dit pourquoi (Python ou Herdr trop ancien, voir les
[prérequis](docs/install.fr.md#4-ce-que-fait-linstalleur)) ; `hc` doit être là une fois Herdr installé. Sans Python, la
commande finit sur une ligne `ACTION:`.

## 3. Installer la base

`<install> --lang fr` installe la base du setup, sans mod optionnel
([chaque étape](docs/install.fr.md#4-ce-que-fait-linstalleur) ; le réseau est nécessaire, et hors ligne il s'arrête sans
rien modifier). Indiquer ensuite à la personne où est la config d'avant :
`~/.config/herdr-app.backup-before-volchan-herd` (`.backup-avant-setup` pour les installations plus anciennes), jamais
supprimée ([sauvegardes](README.fr.md#sauvegardes-et-fichiers-personnels)).

Pour reprendre les mods d'une autre machine de la personne : [`--like`](docs/install.fr.md#mêmes-mods-quune-autre-machine).

## 4. Les mods optionnels

Herdr les propose après l'installation : ne pas les installer d'office. Si la personne en demande :

1. `<install> --list` donne les identifiants, `--doctor` ce qui manque à chaque mod.
2. `<configure> --add <ids séparés par des virgules>` les installe ; `<configure> --remove <ids>` les retire, réglages
   gardés.

À la première installation, `<install> --mods <ids>` ou `--all` fonctionnent aussi (`--all` laisse de côté timesheet et
les mods dont un prérequis manque).

## 5. Vérifier

1. `<install> --doctor` : `ok` vrai, `installed_version` égal à `repo_version`, les mods ajoutés `installed`.
2. Pour chaque mod installé : `herdr-app check ~/.config/herdr-app/mods/<id>` répond `check passed` (sur Linux sans
   bureau, `herdr-app` ne démarre pas : sauter cette étape et le signaler).
3. Herdr ouvert : `herdr-app status` montre `"layout": "islands"` et `"errors": []`. Autre disposition :
   `herdr-app do layout.switch '{"name":"islands"}'`. Herdr fermé : demander à la personne de l'ouvrir.

## 6. Ce qui reste à la personne

- Pendant l'installation, sur un PC Windows avec un serveur SSH : accepter la demande d'autorisation de la
  [garde du core](docs/install.fr.md#garde-du-core-sur-windows) (refusée : l'installation continue sans elle).
- Ouvrir Herdr : la [fenêtre Volchan's Herd](docs/volchan-herd.fr.md#accueil) s'ouvre une fois, pour choisir les mods.
- pull-requests : `gh auth login` (GitHub) ou `az login` (Azure DevOps).
- gh-project : `gh auth login -h github.com -s read:project`.
- timesheet : suivre [sa procédure](home/mods/timesheet/INSTALL.md) (le connecteur Atimeus dans Claude).
- calendar-day : autoriser l'accès au Calendrier quand macOS le demande ; sans Calendrier de macOS ni Outlook classique,
  donner une [adresse iCal](docs/calendar-day.fr.md#obtenir-une-adresse-ical).
- session-bar : relancer les sessions Claude Code ouvertes. Si l'installeur a signalé un échec du plugin :
  `claude plugin marketplace add <clone>/claude-plugins` (sur Windows avec des `/` :
  `C:/Users/<nom>/herdr-setup/claude-plugins`), puis `claude plugin install session-bar@herdr-setup`. Windows :
  désinstaller `session-bar@herdr-mods` s'il est présent ([pourquoi](README.fr.md#dépannage)).
- `~/.local/bin` dans le PATH si l'installeur l'a signalé (macOS, Linux) ; un nouveau terminal sur Windows.

## Mises à jour

Herdr les propose de lui-même ([Mises à jour](README.fr.md#mises-à-jour)). À la main : `<configure> --check`, puis
`<configure> --update`, qui garde les mods installés et les réponses données.
