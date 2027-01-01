# Arborescence de fichiers

[English](filetree.md)

L'arborescence de fichiers montre le dossier du terminal actif sous forme d'arbre à la façon d'un IDE : état git sur
chaque fichier, nombre de lignes modifiées, résumé de la branche, recherche dans tout le dossier, aperçus, menu du clic
droit pour copier des chemins, créer, supprimer ou envoyer des fichiers à l'agent, glisser-déposer, et copies vers les autres
machines ou depuis elles. Elle suit le pane actif d'un espace à l'autre et d'une machine distante à l'autre.

![L'arborescence avec les couleurs git, les compteurs de lignes et un résumé de branche d'une ligne](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/filetree-tree.png)

## Gestes principaux

| Geste | Effet |
|---|---|
| Double-clic ou **Entrée** sur un fichier | l'ouvrir |
| Clic droit | copier les chemins, créer, supprimer, envoyer à l'agent ; sur une autre machine, télécharger |
| Déposer des fichiers du Finder ou de l'Explorateur sur un dossier | les y copier, sur une autre machine aussi |
| **/** | filtrer |
| Glisser une ligne sur un dossier, ou hors de l'arbre | la déplacer, ou la déposer dans une autre application |

## Où la trouver

- Le premier onglet de l'**îlot Fichiers**, en haut de la colonne de gauche (voir
  [Islands](islands.fr.md#îlot-fichiers)).
- Mod optionnel : l'installer depuis la [fenêtre Volchan's Herd](volchan-herd.fr.md) (**Arborescence de fichiers**) s'il
  a été ignoré.

## Prérequis

- Rien à configurer. git sert aux couleurs et aux compteurs git quand le dossier est un dépôt.
- herdr-core (`hc`, installé avec Herdr) pour créer et supprimer des fichiers, et pour les copier d'une machine à
  l'autre.
- Pour copier vers une machine Windows ou depuis elle : Git pour Windows sur cette machine (son `sh`).
- Facultatif : Neovim, si l'on choisit d'y ouvrir les fichiers (le mod propose de l'installer).
- Facultatif : Bun et un hook Claude Code, pour les couleurs d'activité et la liste Récents (voir
  [Réglages](#réglages)).
- Les icônes viennent du mod file-icons, installé avec le setup.
- macOS, Linux ou Windows.

## Réglages

Fichier facultatif `~/.config/herdr-app/mods/filetree/config.json` (conservé d'une mise à jour à l'autre). Sans lui, les
valeurs par défaut s'appliquent :

```json
{ "open": "pane", "column": "date", "activity": "reads and writes", "follow": true }
```

| Clé | Valeurs | Par défaut |
|-----|---------|------------|
| `open` | `"pane"` : visionneuse de fichiers à côté du terminal ; `"nvim"` : Neovim dans un nouveau pane ; `"preview"` : dans le panneau ; `""` : l'application par défaut ; tout autre texte : une commande, avec `{path}` et `{dir}` remplacés | `"pane"` |
| `column` | `"date"` ou `"size"` : la colonne affichée en premier | `"date"` |
| `activity` | `"reads and writes"`, `"reads"`, `"writes"` : quelle activité de Claude Code est affichée ; toute autre valeur la désactive | `"reads and writes"` |
| `follow` | `true` : les dossiers s'ouvrent d'eux-mêmes pour montrer l'activité de Claude | `true` |

Un fichier invalide affiche une notification « filetree : config.json n'est pas valide » et les valeurs par défaut
s'appliquent.

**Hook d'activité Claude Code** (facultatif, non installé par le setup) : les couleurs d'activité et la liste Récents
ont besoin d'un hook Claude Code qui lance `bun "$HOME/.config/herdr-app/mods/filetree/bridge.ts"` (Bun requis) à
l'envoi d'un message et à chaque utilisation d'un outil de fichier ou Bash. Voir le README du projet d'origine pour les
réglages exacts du hook.

## Fonctionnalités

### Ligne de filtre et outils

- Un champ de filtre (**Filtrer**) et un **×** pour l'effacer. Saisir du texte cherche dans tout le dossier, y compris les dossiers
  non ouverts (jusqu'à 200 résultats, 12 niveaux de profondeur, 5 dans le dossier personnel ; `node_modules`, `.git` et
  les dossiers de build sont ignorés). **Entrée** saute au résultat sélectionné. États : **Recherche…**, **Aucun résultat**.

  ![Saisir dans le filtre affiche les fichiers correspondants dans tous les dossiers](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/filetree-search.png)
- Deux pastilles de vue : **Arbre** et **Récents**.
- **⋯** affiche une ligne d'outils :
  - dans l'arbre : **↑** (**Dossier parent** : épingle le dossier parent), **⌂** (**Suit le pane actif** /
    **Revenir au dossier du pane actif**), fichiers cachés affichés ou non (**Masquer les fichiers cachés (.)** /
    **Afficher les fichiers cachés (.)**), **Σ** (**Afficher les tailles** / **Afficher les dates**), et **Tout replier** ;
  - dans Récents : **Vider la liste**.

Un dossier épinglé est libéré au changement d'espace.

### Résumé de la branche

Une ligne sous le filtre : la branche, les compteurs d'avance / de retard, le nombre de fichiers modifiés, nouveaux et
supprimés, et le total des lignes ajoutées et retirées ; ou **propre** ; ou **pas de dépôt git**.

### Arbre

- Les dossiers s'ouvrent d'un clic sur le chevron (ou **→** / **l**). Chaque fichier a son icône Material.
- Les noms sont colorés selon l'état git : modifié (jaune), nouveau ou non suivi (vert), supprimé (rouge, barré),
  conflit (rouge), renommé (bleu), ignoré (estompé) ; fichiers cachés atténués. Les liens symboliques montrent « ↪ ».
- À droite : la date (`14:32` aujourd'hui, `4 mars`, `mars 2024`) ou la taille (dossiers compris, « … » pendant le
  calcul) quand le panneau est assez large ; compteurs de lignes `+N` / `−N` sur les fichiers modifiés ; sur les
  dossiers, des pastilles avec le nombre de fichiers nouveaux (`?:N`), modifiés (`M:N`) et supprimés (`D:N`) à
  l'intérieur ; la lettre d'état.
- Les dossiers de plus de 2 000 entrées sont tronqués, avec une note.
- Faire glisser une ligne hors de l'arbre dépose le fichier dans une autre application.
- Faire glisser une ligne sur un dossier du même arbre l'y déplace (sur un fichier : dans le dossier de ce fichier).
  Un nom déjà présent dans ce dossier n'est pas touché ; un dossier ne peut pas aller dans lui-même. Une notification
  « Déplacé » ou « Déplacement incomplet » dit ce qui s'est passé. Le dossier sous le glissement est
  surligné ; rester 1 s sur un dossier fermé l'ouvre, pour descendre plus loin.
- Pied du panneau : le chemin sélectionné, et quand le hook Claude Code est actif, la dernière action git de l'agent (« commité
  3f9a2c1 Add checkout validation », « push en cours… », « échec : push »).
- États vides : **Aucun dossier**, **Dossier vide**, **Chargement des fichiers…**, **Impossible d'ouvrir ce dossier**.

### Ouvrir des fichiers

Double-clic sur un fichier ou **Entrée** : par défaut, il s'ouvre dans un pane de
[visionneuse de fichiers](file-viewer.fr.md) à droite du pane actif (une visionneuse déjà ouverte dans cet onglet est
remplacée). Les images s'y ouvrent toujours. Les autres choix se règlent dans [Réglages](#réglages) : Neovim dans un
nouveau pane, l'aperçu dans le panneau, l'application par défaut, ou une commande personnelle.

Si Neovim est choisi mais pas installé, une boîte de dialogue (**Neovim n'est pas installé**) propose de l'installer dans un nouveau pane (Homebrew, apt, dnf ou
apk ; sur Windows, le zip officiel).

### Aperçu

**p** ou **Espace** sur un fichier (ou l'entrée **Aperçu** du menu) l'affiche dans le panneau : code coloré, Markdown
rendu. L'en-tête a **‹** (**Retour à l'arbre (Échap)**), le chemin, **↗** (**Ouvrir avec l'app par défaut (o)**), **⧉** (**Copier
le chemin**) et **@** (**Envoyer à l'agent**). Quand les fichiers s'ouvrent dans l'application par défaut ou une commande
personnelle, les fichiers des espaces distants s'ouvrent ici à la place.

### Menu du clic droit

![Le menu du clic droit et la boîte de dialogue de suppression](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/filetree-menu.png)

Sur un fichier ou un dossier : **Aperçu formaté** (fichiers Markdown, dans un pane de visionneuse), **Modifier avec
Neovim**, **Aperçu** (dans le panneau), **Ouvrir avec l'app par défaut**, **Afficher dans le Finder** (**Afficher dans
le dossier** ailleurs que sous macOS), **Copier le chemin relatif**, **Copier le chemin absolu**, **Envoyer à
l'agent** ; puis **Nouveau fichier…**, **Nouveau dossier…** ; puis **Supprimer…** (en rouge). Un fichier d'un
espace distant s'ouvre avec l'application par défaut de cette machine : il est d'abord copié dans
`~/.cache/herdr-filetree/<machine>/` (sur macOS, il est marqué comme téléchargé : Gatekeeper le vérifie avant que quoi
que ce soit ne l'exécute). Une page web (`.html`) s'ouvre plutôt dans le navigateur de cette machine, par un tunnel
SSH vers un petit serveur web sur la machine (Python 3.7 ou plus récent) : les styles, scripts et images posés à côté
se chargent aussi. Le serveur ne sert que le dossier de la page et ce qu'il contient (un lien comme `../style.css` ne
se charge pas), à une adresse qui contient un jeton aléatoire de 128 bits (ni les autres utilisateurs de la machine ni
une page web ne peuvent la deviner) ; il n'écoute que sur `127.0.0.1` de la machine et s'arrête au bout de 4 heures,
sur tous les systèmes. L'affichage dans le Finder n'est proposé que sur cette machine. Sur une autre machine,
**Télécharger** prend le fichier ou le dossier, et **Copier des fichiers ici…**, sur un dossier, ouvre le sélecteur de
fichiers du système : voir [Copies et téléchargements](#copies-et-téléchargements).

![Les menus du clic droit d'un fichier et d'un dossier sur une autre machine, avec Télécharger et Copier des fichiers ici](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/filetree-remote-menu.png)

**Modifier avec Neovim** est proposé sur tous les fichiers sauf les images, sur cette machine comme sur une machine
distante, quel que soit le réglage `open` : le fichier s'ouvre dans Neovim, dans un nouveau pane à droite du pane
actif. Neovim est aussi trouvé sur Windows (dans le `PATH`, ou là où la boîte de dialogue d'installation l'a mis) ;
quand il manque, la même boîte de dialogue d'installation s'affiche.

### Créer, supprimer, déposer

Ces actions s'ouvrent dans de petites fenêtres déplaçables au-dessus de l'application assombrie (**Échap** ou un clic à
l'extérieur les ferme).

- **Nouveau fichier** / **Nouveau dossier** (menu, ou **n** / **N**) : demande un nom et crée l'élément dans le dossier
  sélectionné. Erreurs : « Un nom ne peut pas être vide ni contenir / », « {name} existe déjà ».
- **Supprimer** (menu, ou **Suppr** / **Retour arrière**) : demande d'abord. Sur cette machine, le fichier part à la
  corbeille ; un dossier part avec tout son contenu. Sur une machine distante, il n'y a pas de
  corbeille : la boîte de dialogue prévient en rouge que c'est définitif. Une notification indique ensuite « Mis à la
  corbeille » ou « Supprimé ».
- **Déposer des fichiers** depuis le Finder ou l'Explorateur sur un dossier de l'arbre : il s'allume, et ils vont
  dedans. Un dossier fermé s'ouvre après 1 s, et la liste défile près de ses bords. À côté des dossiers, l'arbre demande
  où : un clic sur un dossier l'ouvre, **Copier ici** copie, **Échap** abandonne. Sur cette machine, une notification dit
  ce qui a été copié, et un nom déjà là n'est pas touché. Sur une machine distante, voir ci-dessous.

### Copies et téléchargements

Entre cet ordinateur et une autre machine de Herdr, dans les deux sens. Une seule carte, en bas à droite, les suit tous.

| Pour | Faire | Où ça va |
|---|---|---|
| Copier vers une machine | Déposer des fichiers ou des dossiers sur un dossier de l'arbre, ou **Copier des fichiers ici…** (clic droit sur un dossier), ou **C** | Le dossier allumé, celui du clic droit ou celui qui est sélectionné (pour un fichier sélectionné : le dossier qui le contient) |
| Télécharger | **Télécharger** (clic droit sur un fichier ou un dossier), ou **D** | Le dossier **Téléchargements** de cet ordinateur |

![La carte des copies et des téléchargements : une copie en cours, un nom déjà pris, un téléchargement terminé](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/filetree-copies.png)

**Pendant le transfert**, la carte montre l'avancement et le temps restant. **Réduire** en fait une pastille avec le
pourcentage, au même coin ; un clic dessus rouvre la carte. Elle revient seule, une fois, pour une question, un échec ou
la fin. La copie continue quand la fenêtre de Herdr se ferme.

**Quand un nom est déjà pris** :

- dans une copie, la carte demande : **Garder les deux** (le nouveau devient `rapport (2).pdf`), **Remplacer** ou
  **Passer**. Une réponse vaut pour tous les noms déjà pris, et la carte dit de quel côté sont les fichiers les plus
  récents. Le reste est copié sans attendre ;
- un dossier est remplacé en entier, jamais fusionné, après une seconde question : l'ancien est supprimé de la machine
  une fois le nouveau complet, et il n'y a pas de corbeille là-bas ;
- un téléchargement ne demande rien et ne remplace rien : il devient `rapport (2).pdf`.

**Annuler** retire ce que cette copie avait déjà apporté, et le dit. Ce qui a été remplacé reste, comme tout fichier
modifié ou arrivé là depuis. Si la machine ne répond pas, la carte dit qu'une copie incomplète y reste, dans un dossier
caché : le prochain transfert avec cette machine la retire.

**Quand la connexion coupe**, de nouveaux essais durent une minute, puis le transfert s'arrête. **Reprendre** continue où
il en était.

**À la fin**, la carte part après 10 s si tout s'est bien passé ; un échec ou une question reste.

- **Afficher dans le Finder** (**Afficher dans le dossier** ailleurs) montre ce qui a été téléchargé. Sur macOS et
  Windows, c'est marqué comme téléchargé, comme le fait un navigateur.
- **Retirer la copie** défait une copie finie, pour une erreur de dossier. Seul part ce que cette copie a créé et que
  personne n'a modifié depuis, et la carte nomme ce qui est gardé. Le bouton est absent si quelque chose a été remplacé.
- **Copies et téléchargements**, dans la [palette de commandes](shortcuts.fr.md#herdr-lui-même), montre la carte et lui
  donne le clavier : **Tab** passe au bouton suivant, **Entrée** l'active, **Échap** rend le clavier. Quand rien n'est en
  cours, elle montre le dernier transfert bien terminé, pendant une semaine, avec les mêmes boutons.

**Limites** :

- 80 000 fichiers et dossiers au plus dans un transfert ;
- les liens symboliques ne sont ni suivis ni copiés, et la carte dit combien il y en avait ;
- quand cet ordinateur est sous Windows, sauf s'il est réglé pour accepter les chemins longs, un fichier ou dossier dont
  le chemin entier y atteint 260 caractères (environ 210 pour un téléchargement) n'est pas copié : la carte le compte
  comme manquant, et nomme les premiers ;
- entre cet ordinateur et une autre machine : pas d'une machine distante à une autre.

Les fichiers vont droit à la machine, par la connexion que Herdr a déjà avec elle : rien ne passe par un autre service.
Cette connexion porte aussi ses terminaux : la copie se fait donc par petits morceaux, et taper là-bas reste possible.

### Envoyer à l'agent

**a** (ou l'entrée du menu, ou **@** dans l'aperçu) saisit `@chemin` dans l'agent de l'onglet affiché, comme une
mention, et remet le presse-papiers en place. Sans agent dans l'onglet : « Aucun agent dans cet onglet », « En lancer un,
puis renvoyer le chemin ».

### Récents et activité de Claude

Avec le hook Claude Code installé (voir [Réglages](#réglages)), l'arbre montre ce que Claude Code fait dans le
dossier : les fichiers qu'il lit clignotent en violet, ceux qu'il écrit en orange, les commits en vert, avec un fondu
sur 45 secondes ; les dossiers s'ouvrent d'eux-mêmes pour montrer l'activité ; un fichier mentionné avec `@` dans un
message est sélectionné. La vue Récents liste ces fichiers, les plus récents d'abord, avec une pastille L / É / C, le
dossier, « lu », « écrit » ou « commité » et l'âge ; **→** ou **l** affiche le fichier dans l'arbre. Sans le hook,
Récents reste vide : « Les fichiers que Claude lit et écrit ici s'affichent dans cette liste ».

![L'arbre montrant les lectures et les commits de Claude, et la vue Récents](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/filetree-activity.png)

### Touches Neovim

La pastille **touches nvim** dans l'en-tête d'un pane Neovim ouvre un aide-mémoire : **Touches Neovim**, « En mode
normal. Appuyer d'abord sur Échap si une touche tape du texte. », puis les modes, enregistrer et quitter, se déplacer,
éditer, chercher, fenêtres et onglets, aide.

### Clavier

Avec le panneau actif :

| Touche | Action |
|--------|--------|
| **j** / **k**, **↑** / **↓**, **Pg préc** / **Pg suiv**, **Début** / **Fin** | Se déplacer |
| **l** / **→**, **h** / **←** | Ouvrir / fermer un dossier |
| **Entrée** | Ouvrir le fichier |
| **Espace** | Ouvrir ou fermer un dossier, afficher l'aperçu d'un fichier |
| **p** | Aperçu |
| **y** / **Y** | Copier le chemin relatif / absolu |
| **a** | Envoyer `@chemin` à l'agent de l'onglet |
| **D** | Sur une autre machine : télécharger le fichier ou le dossier sélectionné |
| **C** | Sur une autre machine : copier des fichiers dans le dossier sélectionné |
| **.** | Afficher ou masquer les fichiers cachés |
| **/** | Filtrer |
| **Échap** | Effacer le filtre ou la sélection ; dans un aperçu, retour à l'arbre |
| **1** / **2** | Arbre / Récents |
| **n** / **N** | Nouveau fichier / nouveau dossier |
| **Suppr** / **Retour arrière** | Supprimer |
| **o** | Dans un aperçu, ouvrir avec l'application par défaut |

## Origine et modifications du setup

L'arborescence vient de [github.com/cybertron288/herdr-mods](https://github.com/cybertron288/herdr-mods)
(`filetree`), lui-même un portage de claude-code-filetree. L'installeur la télécharge à un commit enregistré et
applique les modifications du setup :

- un double-clic ou **Entrée** ouvre le fichier dans un pane de [visionneuse de fichiers](file-viewer.fr.md) à côté du
  terminal (au lieu de l'application par défaut), avec une option pour l'ouvrir plutôt dans Neovim ; les images vont
  toujours dans la visionneuse ;
- création de fichiers et de dossiers, et suppression (vers la corbeille sur cette machine), depuis le menu ou au
  clavier ;
- dépôt de fichiers depuis le Finder ou l'Explorateur dans un dossier de l'arbre, sur cette machine ou une machine
  distante ; glisser des lignes vers d'autres applications ; télécharger depuis une machine distante ;
- un aspect compact pour l'îlot : le filtre d'abord, un résumé de branche d'une ligne, des icônes dans le menu, des
  boîtes de dialogue déplaçables ;
- les dossiers distants fonctionnent (un aller-retour par actualisation), actualisations plus légères, aucun
  travail quand la fenêtre est masquée ;
- un aide-mémoire des touches Neovim, ouvert depuis l'en-tête des panes Neovim.

Tous les libellés, ceux d'origine comme ceux ajoutés par le setup, suivent la langue du setup (français ou anglais).

## Dépannage

- **« Aucun dossier »** : aucun terminal n'est actif et l'espace n'a pas de dossier. Cliquer dans un terminal.
- **« Impossible d'ouvrir ce dossier »** : le dossier n'existe plus ou n'est pas lisible.
- **Pas de couleurs git** : le dossier n'est pas dans un dépôt git.
- **Les fichiers s'ouvrent dans l'application par défaut au lieu d'un pane** (ou l'inverse) : vérifier `open` dans
  `config.json`.
- **Récents reste vide** : le hook Claude Code n'est pas installé (voir [Réglages](#réglages)).
- **Une copie ou un téléchargement échoue** : la carte dit pourquoi ; **Reprendre** continue où il en était. L'icône au
  bout de son titre copie l'erreur.
- **Une page web distante ne s'ouvre pas** : la machine a besoin de `python3` (3.7 ou plus récent), et cette machine
  de `curl` ou `wget`.
