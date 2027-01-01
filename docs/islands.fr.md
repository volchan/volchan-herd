# Islands

[English](islands.md)

Islands est l'apparence de tout le setup : chaque partie de la fenêtre Herdr est une carte arrondie (un « îlot ») qui
flotte au-dessus du fond d'écran, avec un rail étroit d'espaces à gauche, une barre du haut avec les onglets, des
panes de terminal encadrés au centre, et des colonnes latérales de panneaux. Cette page décrit la disposition et les
parties qui lui appartiennent : le rail, la barre du haut, les en-têtes de pane, l'îlot Fichiers / Modifications /
Git, les menus du clic droit, les notifications et le déplacement des blocs latéraux. Les panneaux qui remplissent
les colonnes latérales ont leurs propres pages.

![La disposition islands](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/islands-overview.png)

## Gestes principaux

| Geste | Effet |
|---|---|
| Survoler le rail | ouvrir le tiroir des espaces |
| Clic, double-clic, glisser sur un onglet | l'afficher, le renommer, le déplacer |
| Clic droit sur un onglet, un terminal ou un espace | son menu |
| Glisser un bloc latéral par son en-tête | le déplacer |
| **⇧⌘P** (ailleurs **Ctrl ⇧ P**) | Commandes |

## Où la trouver

L'installeur passe Herdr sur la disposition islands. Elle est toujours active ; il n'y a rien à ouvrir. Pour y revenir
après en avoir essayé une autre, utiliser le sélecteur de disposition de Herdr (**Cmd+Maj+L** dans les touches du
setup, **Ctrl+Maj+L** sur Windows et Linux).

## Prérequis

- Herdr avec le setup installé. macOS, Linux ou Windows.
- git, pour l'onglet Modifications, les entrées worktree et Nettoyer les branches… du menu d'un espace et la ligne
  git de la liste des espaces.
- La police JetBrainsMono Nerd Font, installée par l'installeur, pour le code, les chemins et les compteurs.

## Réglages

- **Opacité des îlots** : la valeur par défaut du setup dans
  `~/.config/herdr-app/mods/islands-workspace-chrome/settings.json`, la valeur réglée dans Herdr (gardée par les mises à jour du setup, une seule pour toute l'app, machines distantes
  comprises) dans
  `~/.config/herdr-app/data/islands-workspace-chrome/opacity.json` (mêmes clés, il l'emporte) :

  ```json
  { "opacity": 0.95, "main_opacity": 0.95 }
  ```

  `opacity` est le remplissage des îlots et des panneaux latéraux, `main_opacity` le fond des panes de terminal et de
  leurs en-têtes, de 0 (totalement transparent) à 1 (opaque). La valeur par défaut du setup est 0,95 : le fond d'écran
  transparaît légèrement. Les changements s'appliquent dès l'enregistrement du fichier. `opacity` et `main_opacity`
  partagent un curseur dans la [section Apparence](wallpaper.fr.md) de Volchan's Herd, qui règle les deux à la même valeur
  dans `opacity.json`.
- **Fond d'écran** : voir [Fond d'écran](wallpaper.fr.md).
- **Thème** : la disposition suit le thème choisi dans les réglages de Herdr.
- **Langue** : les libellés du setup suivent le sélecteur de la [fenêtre Volchan's Herd](volchan-herd.fr.md).
- **Raccourcis clavier** : voir [Raccourcis clavier et commandes](shortcuts.fr.md).

## Plan de la disposition

![Tout le setup, chaque bloc légendé](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/setup.png)

Les raccourcis de chaque système sont dans [Raccourcis clavier et commandes](shortcuts.fr.md).

- **Rail** (bord gauche) : boutons de fenêtre, espaces et boutons du pied du rail.
- **Colonne latérale gauche** : [Stats machine](stats-panel.fr.md) en haut, l'**îlot Fichiers**
  ([Arborescence de fichiers](filetree.fr.md), [Modifications](#onglet-modifications),
  [Graphe git](git-graph.fr.md)), puis [Contrôles DevPod](devpod-controls.fr.md) et
  [Ports redirigés](port-forward.fr.md).
- **Centre** : la barre du haut (onglets et **Commandes**) et les panes de terminal.
- **Colonne d'infos de droite** : [Calendrier du jour](calendar-day.fr.md) en haut, puis
  [Saisie des temps](timesheet.fr.md), [Pull requests](pull-requests.fr.md) et [Projet GitHub](gh-project.fr.md)
  (masqué quand le dépôt n'a pas de projet).
- **Bas** : la [barre de session Claude Code](session-bar.fr.md).

Les mods optionnels non installés ne laissent pas de trou : leurs blocs sont retirés de la disposition. Les deux
colonnes latérales se redimensionnent en faisant glisser leur bord (de 240 à 600 pixels). Herdr retient les tailles,
les blocs masqués et l'onglet ouvert de l'îlot Fichiers.

## Rail

### Boutons de fenêtre

Sur macOS, les trois boutons colorés du système sont en haut du rail. Sous Windows et Linux, le setup dessine trois boutons
ronds au même endroit : fermer, réduire, agrandir (les symboles apparaissent au survol ; agrandir devient restaurer
quand la fenêtre est agrandie). Faire glisser le haut du rail, la bande d'onglets ou la zone autour de **Commandes** déplace la
fenêtre ; un double-clic l'agrandit.

### Espaces

![Le rail replié et le tiroir ouvert](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/islands-rail-drawer.png)

Replié (par défaut), le rail montre une tuile par espace :

- deux caractères du nom de l'espace : les initiales de ses deux premiers mots (« AS » pour acme-shop), sinon celles du
  premier et du dernier, sinon ses deux premières lettres, sinon un chiffre. Deux tuiles d'une machine ne les partagent
  jamais, et réordonner n'en change aucune ;
- l'espace affiché est teinté avec la couleur d'accent, entouré, et marqué d'une petite barre au bord du rail ;
- une petite marque en haut à droite quand un agent de l'espace travaille, attend une réponse ou a terminé ; un
  presse-papiers violet quand une [relecture Plannotator](reviews.fr.md) y attend (la marque rouge d'un agent bloqué
  reste prioritaire). Une tuile [mise en avant](#ce-qui-est-mis-en-avant) est teintée de la couleur de son état, celle de
  l'espace affiché aussi ;
- pas d'infobulle : quand le pointeur reste sur une tuile, le tiroir s'ouvre. Quand le rail reste replié (par
  exemple avec le pointeur tout au bord de la fenêtre), une carte à côté de la tuile montre le nom de l'espace, sa
  branche ou son dossier, et l'état de son agent ;
- un clic affiche l'espace, un clic droit ouvre le [menu de l'espace](#menus-du-clic-droit) ;
- une tuile **+** en pointillés termine la liste de chaque machine dépliée et y crée un espace, dans le dossier personnel
  (infobulle **Nouvel espace** ; avec des machines distantes **Nouvel espace sur ce Mac** / **sur ce PC** / **sur cette
  machine**, ou **Nouvel espace sur build-box**). Une machine repliée n'en a pas : la déplier. Sans espace, cette machine
  garde sa tuile ;
- avec des machines distantes, chaque machine a une boîte au-dessus de ses tuiles : son nom (« mac », « pc » ou « local »
  pour cette machine, un nom long coupé au milieu), un chevron, son nombre d'espaces, et sa propre marque ou, repliée,
  l'état le plus urgent de ce qui y reste. Une infobulle dit tout en toutes lettres. Un clic sur la boîte replie ou
  déplie la machine ;
- repliée, seuls l'espace affiché et ceux mis en avant restent sous la boîte ; ils y rentrent après la réponse, une fois
  regardés ou quittés, quand le pointeur est hors du rail. Rien ne se replie tout seul ;
- les machines sans espace viennent en dernier, sous une ligne comme « 6 autres » : chaque boîte a un **+** pour y créer
  un espace, ou dit pourquoi ce n'est pas possible. Un clic sur la ligne les replie ; elles reviennent quand une machine
  est ajoutée.

Ce qui est plié ou hors de vue garde un signe :

- la boîte d'une machine repliée porte son état le plus urgent, et un agent bloqué n'est jamais replié ;
- une machine injoignable a une boîte estompée avec la marque hors ligne, ses tuiles à demi estompées, et pas de **+** ;
  pendant qu'elle se connecte ou charge, sa boîte affiche **…**. Herdr garde les tuiles d'une machine perdue pendant
  qu'il tourne, pas après un redémarrage : elle est alors parmi les machines sans espace ;
- ce qui est mis en avant au-dessus ou au-dessous de la partie visible est compté dans une pastille au bord concerné,
  pour l'état le plus urgent seulement, dans sa couleur ; un clic y fait défiler. Le pointeur posé sur la pastille
  n'ouvre pas le tiroir ;
- quand l'espace affiché change (clic, raccourci, recherche), le rail défile jusqu'à lui, jamais tant que le pointeur
  est sur le rail.

#### Ce qui est mis en avant

Un agent bloqué l'est toujours. Dans [Volchan's Herd › Général](volchan-herd.fr.md#général), **Barre des espaces : mettre
en avant** ajoute les agents terminés (bleu) et les relectures Plannotator (violet), désactivés au départ. Pour chaque
état mis en avant :

- **Une tuile chacun** (les agents bloqués au départ) : chaque espace sort sous sa machine repliée. Un clic sur sa tuile
  ouvre l'agent bloqué ou terminé, dans son onglet (l'espace, pour une relecture) ;
- **Rassemblés** (les agents terminés et les relectures au départ) : un espace seul garde ses deux caractères ; à partir de deux
  espaces d'une machine repliée, une tuile porte le nombre de leurs agents dans cet état (ou de leurs relectures), et le
  rail élargi l'écrit (« 6 agents terminés ») et nomme les premiers. Un clic va à l'agent du premier (à son espace pour
  une relecture). L'espace affiché garde sa propre tuile. Une machine dépliée ne rassemble rien.

Parmi les tuiles rassemblées, les rouges viennent avant les violettes, puis les bleues. Un espace où un agent a terminé
et d'autres travaillent porte deux marques, bleue en haut et jaune en bas, et le rail élargi écrit « 1 terminé · 2 en
cours ». Tant que le pointeur est sur le rail, les tuiles sous une boîte gardent leur place, une tuile rassemblée
réduite à un espace aussi : une nouvelle vient après elles, et seul un agent bloqué en ajoute une. Une tuile que vous
glissez sur une autre se déplace aussitôt. Après 30 secondes sans mouvement, le pointeur compte comme parti.

**Tiroir** : quand le pointeur reste un instant sur le rail (une tuile d'espace ou un bouton du pied), celui-ci
glisse et s'ouvre ; un passage rapide vers le bord de la fenêtre ne l'ouvre pas. Il se replie quand le pointeur le
quitte. Le rail élargi est le rail replié avec une colonne de texte à côté, avec les mêmes lignes : tuiles, boîtes et
marques gardent leur place, et le défilement est conservé. L'espace affiché a un seul cadre autour de toute sa ligne,
teinté et entouré, à la place d'une tuile entourée ; la ligne sous le pointeur reçoit le même cadre, dans la couleur de
survol. On y
lit :

- à côté d'une tuile, le nom de l'espace et une seconde ligne : une pastille jaune avec la branche et les compteurs
  d'avance / de retard (par exemple « feat/wishlist ↑2 ↓1 ») quand la branche est inhabituelle (ni main ni master, ni le
  nom de l'espace) ou pas synchronisée ; sinon, un court état de l'agent (**agent en cours**, **agent bloqué**, **agent
  terminé**, **relecture en attente**), la branche ou le dossier ; les agents terminés mis en avant sont comptés (« 2 terminés », « 1 terminé · 2 en cours ») ;
- un espace de worktree est juste sous l'espace de son checkout principal, son nom en retrait ;
- à côté de la boîte d'une machine : son nom entier, puis son nombre d'espaces et son état (« 5 espaces · 4 en cours »,
  « en veille », « connexion… ») ; un clic sur la ligne la replie ou la déplie ;
- une machine reconstruite ou remplacée affiche « reconstruite · » et **Connecter** (infobulle **Cette machine a été
  reconstruite ou remplacée. Cliquer pour se connecter à la nouvelle.**), puis **Connexion…** ; une erreur s'affiche en
  rouge ;
- à côté de la tuile **+**, **Nouvel espace**, ou **Nouvel espace sur ce Mac** (PC, cette machine, build-box) avec des
  machines distantes ;
- à côté de « 6 autres », « machines sans espace » et le nombre d'injoignables ; à côté de chacune de leurs boîtes,
  **Nouvel espace ici**, **Chargement…**, ou pourquoi elle ne répond pas.

Dans le rail élargi, faire glisser une ligne sur une autre ligne de la même machine réordonne les espaces (un trait
d'accent montre où elle atterrit), et un clic droit sur une ligne ouvre le [menu de l'espace](#menus-du-clic-droit).

Clavier : les [raccourcis des espaces](shortcuts.fr.md#espaces). Propre au rail : le raccourci de l'agent à voir suivant
ne fait rien tant que le rail est masqué. Il passe par les agents bloqués, puis les relectures, puis les agents
terminés, ceux qui sont mis en avant.

### Pied du rail

Des boutons d'icônes en bas du rail, en trois groupes séparés par un trait fin : Relectures ; Conteneurs et Revive ;
puis Volchan's Herd, Ajouter une machine et les réglages de Herdr. Quand le rail est replié, chacun a une infobulle avec
son nom ; dans le tiroir ouvert, le nom est écrit à côté de l'icône. Quand le pointeur reste sur eux, le tiroir
s'ouvre, comme sur les espaces.

| Bouton | Ouvre | Marques |
|--------|-------|---------|
| **Relectures** (presse-papiers coché ; libellé « 3 relectures en attente », ou avec une seule relecture son titre, son espace et son ancienneté) | La [liste des relectures](reviews.fr.md). Affiché seulement quand une relecture Plannotator attend. | Violet, avec un compteur ; ambre quand les seules relectures restantes appartiennent à des machines qui ne répondent plus |
| **Conteneurs** (icône d'orbite pour OrbStack, marque Docker sinon ; libellé avec le moteur et sa version, par ex. « OrbStack 2.2.5 ») | La [fenêtre Conteneurs](containers.fr.md) de la machine de l'espace affiché. Affiché seulement quand cette machine a Docker. | Point d'accent et « {moteur} {version} disponible » quand une mise à jour d'OrbStack, de Docker Desktop ou de Docker Engine est sortie |
| **Revive** | La [fenêtre Revive](revive.fr.md). Affiché seulement quand Revive est installé. | |
| **Volchan's Herd** | La [fenêtre Volchan's Herd](volchan-herd.fr.md) ; sa section Apparence contient les réglages du [fond d'écran](wallpaper.fr.md). Avec une nouvelle version du setup, elle s'ouvre sur [Mises à jour](volchan-herd.fr.md#mises-à-jour) | Une pastille numérotée quand une nouvelle version du setup est sortie ; sinon une icône d'accent et une petite marque tant que quelque chose reste : réglages à faire, mods optionnels ajoutés par une nouvelle version et pas encore affichés, dossier du setup disparu, même si la fenêtre n'a jamais été ouverte. Elle s'ouvre d'elle-même une fois, sur son accueil, au premier lancement après une première installation |
| **Ajouter une machine** | Le dialogue de Herdr pour ajouter une machine distante via SSH | |
| **Réglages de Herdr** | Les réglages de Herdr (aussi **Cmd+,**, ailleurs **Ctrl+,**) | Point d'accent quand une mise à jour de Herdr est prête |

![Le pied du rail dans le tiroir ouvert, avec ses marques](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/islands-rail-foot.png)

Conteneurs et Volchan's Herd s'ouvrent comme des boîtes de dialogue au-dessus de l'application assombrie ; ouvrir
l'une ferme l'autre.

## Barre du haut

### Onglets

![La barre du haut](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/islands-topbar.png)

- Le nom de l'espace affiché, puis une pastille par onglet, puis **+**.
- L'onglet actif est teinté avec la couleur d'accent et a un petit **x** pour le fermer.
- Une marque avant le nom quand l'agent de l'onglet travaille, attend une réponse ou a terminé.
- Noms d'onglets : le nom donné, sinon le nom du programme (ou « Terminal ») ; un onglet zoomé se termine par « Z ».
- **Clic** pour afficher un onglet, **double-clic** pour le renommer, **glisser** un onglet sur un autre pour les
  réordonner, **clic droit** pour le [menu de l'onglet](#menus-du-clic-droit).
- **Défiler** ou balayer sur la bande pour aller à l'onglet précédent ou suivant (un onglet par balayage).
- **Déposer des fichiers** depuis le Finder ou l'Explorateur sur la bande : jusqu'à 4 fichiers s'ouvrent dans des panes
  de [visionneuse de fichiers](file-viewer.fr.md) à côté du pane actif (les visionneuses déjà ouvertes dans cet onglet
  sont remplacées).
- Quand les onglets ne tiennent pas, les onglets inactifs se réduisent à l'icône de leur programme (le nom dans une
  infobulle) ; avec encore plus d'onglets, ceux qui entourent l'onglet actif sont affichés et ceux des bords
  s'estompent.
- **+** (infobulle **Nouvel onglet**) ouvre le menu de création de Herdr : un terminal, un agent, un nouvel espace, un
  worktree nouveau ou existant.

Clavier : les [raccourcis des onglets](shortcuts.fr.md#onglets).

### Commandes

À l'extrémité droite de la barre du haut, une case **Commandes** affiche le raccourci (**⇧⌘P** sur macOS,
**Ctrl ⇧ P** ailleurs). Cliquer dessus ouvre la palette de commandes de Herdr.
Les commandes et fenêtres du setup y sont sous **Volchan's Herd**, trouvables par des mots anglais ou français (titres
en anglais) ; celles qu'un bloc exécute (agent à voir suivant, une section de Volchan's Herd, les stats, le calendrier,
la saisie des temps) ne font rien tant que ce bloc est masqué.

## En-têtes de pane

Chaque pane de terminal a un en-tête de 30 pixels, même quand il est seul dans son onglet.

![Deux panes avec leurs en-têtes, l'un survolé](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/islands-pane-headers.png)

- L'icône du programme (les agents en couleur d'accent) et le nom du pane (le nom donné, sinon celui du programme, par
  exemple « Claude Code » ou « zsh »).
- Pour les agents, le titre courant de l'agent après un point, par exemple « Claude Code · Refactor auth middleware ».
- Le dossier courant, le dossier personnel étant affiché `~`.
- L'état de l'agent : une marque et un mot court quand il travaille (**en cours**), attend une réponse (**attend une
  réponse**, en rouge) ou a terminé (**terminé**).
- **touches nvim** sur les panes qui font tourner Neovim (infobulle **Aide-mémoire des touches Neovim**) : ouvre un
  aide-mémoire des touches de Neovim.
- Au survol, quatre boutons à droite : diviser à droite, diviser en bas, zoomer / dézoomer, fermer.
- Cliquer sur l'en-tête donne le focus à ce pane. Le pane actif a un contour clair.

Clavier : les [raccourcis des panes](shortcuts.fr.md#panes).

## Îlot Fichiers

L'îlot en haut de la colonne de gauche contient trois onglets, choisis avec un contrôle segmenté en haut de l'îlot :

- **Fichiers**, l'arbre des fichiers ([Arborescence de fichiers](filetree.fr.md)) ;
- **Modifications**, avec une pastille grise donnant le nombre de fichiers modifiés (masquée à 0) ;
- **Git** ([Graphe git](git-graph.fr.md)).

L'îlot reste toujours ouvert ; cliquer sur un segment ne fait que changer la vue. Le contrôle segmenté est aussi la
poignée de l'îlot pour le [déplacer](#déplacer-les-blocs-latéraux). Tant qu'un autre onglet est affiché, Git ne fait
aucun travail et Modifications ne fait que compter les fichiers modifiés pour sa pastille.

### Onglet Modifications

![L'onglet Modifications avec un diff](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/islands-changes.png)

Les modifications non commitées du dépôt courant, avec un diff et un commit en une étape. Il suit le
terminal actif : son dossier (ou celui de l'espace) et sa machine, il fonctionne donc aussi dans les espaces distants.

- En-tête : **Modifications**, « N fichiers », et le total des lignes ajoutées (vert) et retirées (rouge).
- Liste des fichiers (jusqu'à 1 000 fichiers, avec « Seuls les 1 000 premiers fichiers modifiés sont affichés » au-delà) :
  une lettre colorée (**A** ajouté ou nouveau, **M** modifié, **D** supprimé, **U** conflit), le dossier estompé et le
  nom du fichier, et les compteurs de lignes « +n » / « −n ». Cliquer sur un fichier affiche son diff ; cliquer à
  nouveau le désélectionne. Le diff du premier fichier s'ouvre tout seul.
- Diff : numéros de ligne, en-têtes de bloc, lignes ajoutées en vert et lignes retirées en rouge, défilement horizontal
  pour les longues lignes. Les nouveaux fichiers sont affichés en entier comme des lignes ajoutées. Limites : 1 500
  lignes par diff, longues lignes coupées avec « … (ligne tronquée) ».
- Messages : **Choisir un fichier pour voir ses modifications**, « Fichier binaire · pas de diff texte », « Fichier
  binaire modifié », « Pas de diff texte disponible », « Aperçu impossible pour ce fichier (binaire, trop gros ou
  illisible) ».
- **Barre de commit** : un champ **Message de commit** et un bouton **Commit** (actif dès qu'un message est saisi).
  **Entrée** ou le bouton commite **toutes les modifications, nouveaux fichiers compris** (pas d'indexation fichier
  par fichier). **Commit en cours…** pendant l'opération ; le champ se vide et la liste se rafraîchit à la fin.
  - Si de nouveaux fichiers vont être ajoutés (ou plus de 1 000 fichiers), le premier appui demande une confirmation :
    « N fichiers non suivis seront ajoutés au commit. Entrée à nouveau pour confirmer. » Appuyer à nouveau sur
    **Entrée** (ou recliquer) dans les 8 secondes.
  - En cas d'échec : **Échec du commit :** et le message de git ; le message saisi reste. Un commit dont les
    hooks prennent plus de 10 minutes est arrêté, et la barre le dit. Si le terminal affiché a changé entre-temps, une
    notification le signale.
  - **Échap** quitte le champ.
- États vides : **Aucune modification non commitée**, **Pas de dossier**, **Pas de dépôt git**. Avant la première réponse :
  rien pendant 300 ms, puis une ligne fixe ; après 8 secondes **{machine} tarde à répondre** (**git** sur cet ordinateur) et
  **Réessayer**.
- Si git ne répond pas (machine lente ou injoignable), la liste reste telle quelle, avec **Lecture des modifications
  impossible : nouvel essai sous peu** en dessous (en orange, ou
  en rouge sans liste à montrer) ; le message de git est dans l'infobulle.
- Rafraîchissement : les dépôts locaux se mettent à jour en direct quand les fichiers changent ; les dépôts distants
  toutes les 10 secondes tant que l'onglet est affiché.

## Menus du clic droit

![Le menu d'un espace sur un dépôt git](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/islands-menu-space.png)

Un petit menu s'ouvre au pointeur. Chaque entrée montre son raccourci clavier quand elle en a un. Utiliser la souris,
ou **↑** / **↓** pour se déplacer, **Entrée** pour exécuter et **Échap** pour fermer.

- **Menu d'un onglet** (clic droit sur un onglet) : **Renommer**, **Nouvel onglet**, **Fermer l'onglet** (rouge).
- **Menu d'un terminal** (clic droit dans un terminal ; Maj+clic droit quand son programme prend la souris) :
  **Copier** (la sélection ; dans les programmes qui prennent la souris comme Claude Code, sélectionner
  avec Maj+glisser), **Coller**, **Tout sélectionner**, puis **Renommer**, **Diviser à
  droite**, **Diviser en bas**, **Agrandir**, la destination des clics droits (**Maj+clic droit** ouvre toujours ce menu), **Fermer le pane** (rouge).
- **Menu d'un espace** (clic droit sur une tuile ou une ligne d'espace) : **Renommer** ; quand le dossier de l'espace est
  dans un dépôt git, **Nouveau worktree** et **Ouvrir un worktree** ; quand c'est un worktree lié, **Retirer le
  worktree** ; dans un dépôt git, **Nettoyer les branches…** (ouvre la fenêtre de
  [nettoyage des branches](branch-cleanup.fr.md)) ; **Navigateur…** (ouvre
  [Volchan's Herd › Règles par dossier](volchan-herd.fr.md#règles-par-dossier) dans l'onglet de cette machine, où
  s'ouvrent les liens, avec le dossier et la machine de l'espace préremplis) ; **Compte Claude…** quand la machine de l'espace a Claude Code (ou des règles de compte Claude
  par dossier), avec dessous le compte des nouveaux agents une fois ses règles lues (en ambre « Non connecté : {compte} » quand il n'a pas de connexion ;
  ouvre [Volchan's Herd › Règles par dossier](volchan-herd.fr.md#règles-par-dossier) dans l'onglet de la machine de l'espace, sur son dossier) ; puis
  **Fermer l'espace** (rouge, Herdr demande une confirmation). Les entrées worktree
  ouvrent le dialogue worktree de Herdr. Elles et Nettoyer les branches… apparaissent un instant après l'ouverture du
  menu, une fois que git a répondu.

## Notifications

![Notifications](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/islands-toast.png)

Chaque notification, de Herdr ou d'un mod, s'affiche comme une carte en bas à droite :

- une tuile colorée : bleue pour une information, verte pour un succès, ambre pour un avertissement, rouge pour une
  erreur ; un titre qui se termine par « … » (par exemple « Push en cours… ») affiche la marque « en cours » ;
- le titre et une ligne de texte ; une sortie sur plusieurs lignes montre ses 4 dernières lignes en police à chasse
  fixe ;
- **Ouvrir** quand la notification a une action (par exemple la notification de mise à jour du setup ouvre Volchan's Herd
  › Mises à jour). Quand un agent attend une réponse, elle ouvre la [fenêtre Agents](agents-window.fr.md) sur cet
  agent, même s'il a repris le travail depuis ; sans cette fenêtre, elle va à son terminal, comme celle d'un agent qui a
  fini ;
- une fine barre le long du bord inférieur qui rétrécit à mesure que le temps restant s'écoule (les erreurs n'en ont
  pas et restent jusqu'à leur fermeture) ;
- **x** pour la fermer sans lancer son action. Cliquer sur la carte lance l'action et la ferme.

Quand une machine distante demande une connexion, la carte indique « {machine} demande une connexion », montre la
commande `hc machine login <machine>` et un bouton **Copier** (qui devient **Copié**). Sur un Mac, celle qui signale un
[trousseau inaccessible dans les terminaux](../README.fr.md#dépannage) montre sa commande de la même façon, et
reste jusqu'à **x**.

## Déplacer les blocs latéraux

![Déplacement du bloc Pull requests : contour en pointillés et copie du bloc](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/islands-drag.png)

Les blocs des deux colonnes latérales peuvent être réorganisés en faisant glisser leur en-tête : l'îlot Fichiers (par
son contrôle segmenté), DevPod, Ports redirigés, Saisie des temps, Pull requests et Projet GitHub.

- Appuyer sur l'en-tête et bouger de quelques pixels : le bloc se masque, un contour en pointillés de même taille montre
  où il atterrira, et une petite copie du bloc suit le pointeur.
- Passer au-dessus d'un autre bloc : le contour se place au-dessus (moitié haute) ou en dessous (moitié basse), dans
  l'une ou l'autre colonne latérale.
- Relâcher : le bloc prend la place du contour. Le nouvel ordre est enregistré dans la disposition et survit aux mises
  à jour.

Les barres Stats machine et Calendrier du jour en haut des colonnes restent où elles sont.

## D'où viennent les parties

La disposition et quatre de ses mods viennent du projet islands de
[github.com/CodeyPacker/herdr-mods](https://github.com/CodeyPacker/herdr-mods) (la disposition, l'habillage du rail et
de la barre du haut, la liste des espaces, la bande d'onglets, l'en-tête de pane). L'installeur télécharge les mods à
un commit enregistré et applique les modifications du setup ; la disposition, modifiée aussi, est livrée avec le setup.
Ce que le setup y change de visible :

- un rail de tuiles à deux caractères à la place d'une large barre latérale, qui s'ouvre en tiroir au survol, avec les boutons
  du pied du rail (Conteneurs, Revive, Volchan's Herd sont nouveaux) et leurs badges ;
- trois colonnes au lieu d'une seule zone de travail : l'îlot Fichiers toujours ouvert (avec Modifications et Git), des
  panneaux latéraux, et la barre de session en bas ;
- la case **Commandes** dans la barre du haut, et des boutons de fenêtre dessinés sous Windows et Linux ;
- des actions worktree et des rappels de raccourcis dans les menus du clic droit, le dépôt de fichiers sur les onglets
  pour les ouvrir, un onglet par balayage ;
- des marques d'état discrètes à la place des indicateurs animés, le pane actif entouré, le thème qui n'est plus imposé ;
- le fond d'écran, les notifications, l'onglet Modifications et le déplacement des blocs, qui sont des mods propres au
  setup ;
- des libellés anglais et français ; des vérifications git et des interrogations périodiques plus légères.

L'onglet Modifications, les menus, les notifications et le contour de déplacement sont des mods du setup. Les parties
externes sont mises à jour avec le setup lui-même (Volchan's Herd › [Mises à jour](volchan-herd.fr.md#mises-à-jour)).

## Dépannage

- **La fenêtre ne ressemble pas aux images** : une autre disposition est active. Revenir sur **islands** avec le
  sélecteur de disposition de Herdr.
- **Le rail ne s'ouvre pas au survol** : amener le pointeur dessus et attendre un instant ; un balayage rapide jusqu'au
  bord de l'écran ne l'ouvre pas. **Cmd+B** (**Ctrl+Maj+B** sur Windows et Linux) masque tout le rail ; un
  nouvel appui le fait revenir.
- **Le bouton Conteneurs est absent** : la machine de l'espace affiché n'a pas la commande `docker`. Voir
  [Conteneurs](containers.fr.md).
- **Modifications indique « Pas de dépôt git »** : le terminal actif n'est pas dans un dépôt git. Donner le focus à un
  terminal qui l'est.
- **Échec du commit** : lire le message de git sous le champ. Causes fréquentes : pas d'identité git
  (`git config user.name` et `user.email`), ou un hook pre-commit qui a refusé le commit.
- **Pour envoyer une erreur de Modifications à quelqu'un** : **Copier l'erreur**, la petite icône au bout de sa ligne, la
  copie avec ses noms masqués ([fonctionnement](volchan-herd.fr.md#dépannage)).
- **Un bloc manque dans une colonne latérale** : Projet GitHub se masque quand le dépôt n'a pas de projet ; les mods
  optionnels non installés n'ont pas de bloc. Les installer depuis la [fenêtre Volchan's Herd](volchan-herd.fr.md).
