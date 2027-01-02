# Titres automatiques

[English](auto-title.md)

Titres automatiques nomme chaque onglet d'après ce qu'il fait, par exemple `acme-shop › SHOP-142`, `nvim › cart.ts` ou
`ssh › build-box`. Utile pour distinguer de nombreux onglets sans les renommer à la main.

![Onglets nommés par Titres automatiques](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/auto-title-tabs.png)

## Gestes principaux

| Geste | Effet |
|---|---|
| **Cmd+Alt+T** (Windows et Linux : **Ctrl+Maj+A**) | ouvrir la fenêtre : installer, démarrer ou mettre à jour le service de nommage |
| Renommer un onglet à la main | ce nom est conservé |
| **Échap** | fermer la fenêtre |

Tous les raccourcis du setup : [Raccourcis clavier](shortcuts.fr.md).

## Où le trouver

- **Cmd+Alt+T** sous macOS, **Ctrl+Maj+A** sous Windows et Linux, ouvre la fenêtre contextuelle en bas à
  droite de la fenêtre Herdr.
- La fenêtre contextuelle s'ouvre aussi d'elle-même, une fois, quand le service trouve une nouvelle version.
- Mod optionnel : à installer depuis la [fenêtre Volchan's Herd](volchan-herd.fr.md) (**Titres automatiques**).

**Échap** ferme la fenêtre contextuelle.

## Prérequis

- macOS, Linux ou Windows, en x86_64 ou arm64.
- `curl` et `sh` pour l'installation (Windows : Git Bash, ou PowerShell 5.1).
- Le service démarre à l'ouverture de session : launchd sous macOS, une unité utilisateur systemd sous Linux, le
  Planificateur de tâches sous Windows.
- Les machines distantes ont besoin de leur propre installation du programme.

## Réglages

Aucun dans la fenêtre contextuelle. Le programme lit un fichier facultatif `~/.config/herdr-auto-title/config.env` (limites de
longueur, numéro de position, préférence d'agent, icônes…) ; les clés sont décrites dans le README du projet
d'origine.

## Fonctionnalités

### La fenêtre contextuelle

![La fenêtre contextuelle, service actif et à jour](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/auto-title-popup.png)

Une petite carte avec un point de couleur, **Auto Title**, **Échap**, une ligne d'état et au plus un bouton.

| Ligne d'état | Bouton |
|--------------|--------|
| **Vérification…** | |
| **Pas installé. Les onglets gardent les noms que Herdr leur donne.** | **Installer 0.26.1** |
| « La version 0.26.1 tourne et nomme les onglets. » | |
| « La version 0.22.3 tourne. La version 0.26.1 est sortie. » | **Mettre à jour vers 0.26.1** |
| « La version 0.22.3 est installée mais ne tourne pas. » | **Démarrer** (ou **Mettre à jour vers …** quand une version plus récente existe) |
| Une erreur du programme, par exemple « desktop status: … » | **Réinstaller 0.26.1** |
| « Pas encore disponible sur {système}. » | |

### Installer et mettre à jour

![La fenêtre contextuelle avec une mise à jour](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/auto-title-update.png)

**Installer**, **Mettre à jour vers** ou **Réinstaller** ouvre un onglet de terminal nommé « Installation d'Auto Title » (sur cette
machine, même si un espace distant est affiché). Il affiche « Downloading Auto Title {version} » avec une barre de
progression, vérifie le téléchargement, installe le service, puis ferme son onglet. Pendant ce temps, la fenêtre
contextuelle indique « Installation de {version} dans un nouvel onglet… ». En cas d'échec, l'onglet affiche la raison et « Press Enter to
close. », et la fenêtre contextuelle affiche l'erreur au-dessus de son bouton, par exemple **L'installation a échoué.** ou
**L'onglet d'installation n'a pas terminé.** (au bout de 10 minutes).

**Démarrer** démarre un service installé mais arrêté (« Démarrage… »).

Le travail est fait par un petit programme séparé, `herdr-auto-title`, qui tourne en arrière-plan comme service lancé à
l'ouverture de session ; le mod est la fenêtre qui l'installe, le démarre et le met à jour.

### Comment les onglets sont nommés

- `{projet}` pour un shell dans un dossier de projet (précédé de la position de l'onglet si ce réglage est actif) ;
- `› {branche}` quand la branche n'est pas la branche par défaut, réduite à un identifiant de ticket quand elle en
  contient un ;
- `› {tâche}` pour un agent, d'après son titre de terminal ou sa session ;
- `{programme} › {fichier}` pour un éditeur, `ssh › {hôte}` pour les sessions SSH ;
- un onglet renommé à la main garde son nom ; effacer ce nom rend la main au service.

Les noms suivent la branche (réduite à son identifiant de ticket), la tâche en cours de l'agent (lue dans son titre de
terminal ou ses fichiers de session, sans service d'IA), le programme en cours et le dossier. Les noms trop longs sont
coupés, et un réglage ajoute un numéro de position.

## Origine et modifications du setup

Le mod et le programme viennent de [github.com/kryptamine/herdr-auto-title](https://github.com/kryptamine/herdr-auto-title).
L'installeur télécharge le mod à un commit enregistré et applique les modifications du setup :

- **téléchargements vérifiés** : l'installation ne fait plus confiance au fichier de sommes de contrôle publié avec la
  version ; elle compare le programme téléchargé à des sommes de contrôle écrites dans le setup pour chaque version.
  Une version remplacée ne peut pas se porter garante d'elle-même. La version 0.26.1 est épinglée.
- **français et anglais** : les textes de la fenêtre contextuelle et le nom de l'onglet d'installation suivent la
  langue du setup. Ce qu'affiche l'onglet d'installation reste en anglais.

## Dépannage

- **« Pas installé… »** : cliquer sur **Installer 0.26.1**.
- **« … est installée mais ne tourne pas. »** : cliquer sur **Démarrer**. Si le service s'arrête de nouveau, réinstaller.
- **La mise à jour vers une version plus récente que 0.26.1 échoue** avec « … is not pinned in SHA256SUMS.pinned » ou
  « … does not match its pinned hash » : le setup n'a pas encore vérifié cette version. Garder la version actuelle ;
  le setup épingle les versions plus récentes dans ses mises à jour.
- **Les onglets gardent leurs anciens noms** : un onglet renommé à la main n'est jamais touché ; effacer son nom.
  Vérifier que la fenêtre contextuelle indique que le service tourne.
