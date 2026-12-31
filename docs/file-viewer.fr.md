# Visionneuse de fichiers

[English](file-viewer.md)

La visionneuse de fichiers ouvre un fichier dans un pane à côté du terminal, en lecture seule : du code avec coloration
syntaxique, du Markdown rendu, ou une image. Elle fonctionne aussi pour les fichiers des espaces distants. Elle fait
partie de la base du setup.

![Un fichier TypeScript et un fichier Markdown côte à côte](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/file-viewer-code.png)

## Gestes principaux

| Geste | Effet |
|---|---|
| Double-clic sur un fichier de l'arborescence, ou **Entrée** | l'ouvrir dans un pane visionneuse |
| Déposer jusqu'à 4 fichiers sur les onglets | une visionneuse chacun |
| **Cmd-clic** (Windows et Linux : **Ctrl-clic**) sur `src/cart.ts:42` dans un terminal | l'ouvrir à la ligne 42 |
| **Cmd+Maj+W** (Windows et Linux : **Ctrl+Maj+X**) | fermer le pane |

Tous les raccourcis du setup : [Raccourcis clavier](shortcuts.fr.md).

## Où la trouver

Il n'y a pas de bouton : elle s'ouvre depuis d'autres parties du setup, dans un pane ouvert à droite du pane actif.

- **Arborescence de fichiers** : double-clic sur un fichier, ou le sélectionner et appuyer sur **Entrée** (la façon par
  défaut d'ouvrir les fichiers). Les images s'ouvrent toujours ici. Le menu du clic droit de l'arbre a aussi une entrée
  d'aperçu formaté pour les fichiers Markdown. Une visionneuse déjà ouverte dans l'onglet est remplacée par la nouvelle.
  Voir [Arborescence de fichiers](filetree.fr.md).
- **Bande d'onglets** : déposer jusqu'à 4 fichiers depuis le Finder ou l'Explorateur sur les onglets du haut ; chacun
  s'ouvre dans sa propre visionneuse (les visionneuses déjà ouvertes dans cet onglet sont fermées d'abord). Voir
  [Islands](islands.fr.md#onglets).
- **Terminal** : Cmd-clic (Ctrl-clic sous Windows et Linux) sur un chemin suivi de sa ligne, sur cette machine ou sur une
  autre. Voir [À une ligne](#à-une-ligne).

Elle se ferme comme n'importe quel pane : le **x** de son en-tête, ou **Cmd+Maj+W** sous macOS (**Ctrl+Maj+X** sous
Windows et Linux).

## Prérequis

- herdr-core (`hc`), installé avec Herdr.
- Pour les images d'une machine distante : `scp` avec une connexion SSH par clé vers cette machine.
- macOS, Linux ou Windows.

## Réglages

Aucun. La police suit celle du terminal de Herdr et les couleurs suivent le thème.

## Fonctionnalités

- **Barre de chemin** : le chemin complet du fichier en haut, estompé, coupé s'il est trop long.
- **Code et texte** : en lecture seule, dans la police du terminal, avec la coloration syntaxique du thème. Le langage
  vient de l'extension du fichier (variantes de TypeScript et JavaScript, JSON, YAML, TOML, HTML, Vue, Svelte, scripts
  shell, et toutes les extensions que l'éditeur connaît). Les fichiers sans extension s'affichent en texte brut. Le
  texte se sélectionne, se copie et défile.
- **Markdown** (`.md`, `.markdown`, `.mdx`) : rendu, sélectionnable, avec défilement.
- **Images** (png, jpg, jpeg, gif, webp, bmp, ico, svg, avif) : ajustées au pane.
- **Gros fichiers** : coupés après 400 000 caractères, avec « … (fichier tronqué) » à la fin.
- **Fichiers distants** : le texte est lu via Herdr sur la machine de l'espace ; les images sont d'abord copiées avec
  `scp` (en mode SFTP : un nom avec des espaces ou des caractères spéciaux du shell est pris tel quel ; par la
  connexion de la carte Ports quand elle est active).
- **Dossiers protégés sur macOS** : les fichiers de Téléchargements, Documents ou Bureau sont lus via herdr-core, et
  s'ouvrent donc même si l'application n'a pas elle-même accès à ces dossiers.
- Les copies d'images sont supprimées à la fermeture du pane ; les restes de plus d'un jour sont nettoyés.

![Une image dans la visionneuse](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/file-viewer-image.png)

### À une ligne

Un Cmd-clic (Ctrl-clic sous Windows et Linux) sur un chemin avec sa ligne, dans un terminal, ouvre le fichier à droite de ce
terminal, autour de cette ligne. La barre de chemin se termine par la ligne, et son numéro est plus clair. Le Markdown
montre sa source.

- **Ce qui est pris** : `src/cart.ts:42`, `src/cart.ts:42:7`, `./cart.ts:42`, `/code/shop/cart.ts:42`, `~/shop/cart.ts:42`
  et `src/cart.ts#L42`. Un chemin relatif part du dossier courant du terminal.
- **Ce qui reste comme avant** : un chemin sans ligne, un dossier, un fichier absent ou qui n'est pas du texte, et un lien
  web.
- **Ce que Herdr ne voit pas comme un chemin avec une ligne** : un nom seul (`cart.ts:42` ; écrire `./cart.ts:42`), un
  chemin Windows avec des barres obliques inverses, et les autres façons d'écrire la ligne (`cart.py", line 42`,
  `cart.ts(42,7)`).
- Une ligne après la fin montre la fin du fichier.

Un autre mod pour ces clics : l'ordre est dans `link_handlers`, à la racine de `~/.config/herdr-app/layouts/islands.json`.

### États

- **Chargement…** pendant la lecture du fichier.
- **Aucun fichier** : le pane a été ouvert sans fichier.
- **Ce fichier n'est plus disponible** : le fichier a été déplacé ou supprimé.
- **Lecture du fichier impossible : …** / **Copie du fichier impossible : …** : la raison suit.
- **Pas de réponse à temps : rouvrir le fichier** : la machine a mis trop de temps.
- **Fichier binaire · pas d'aperçu** : le fichier n'est ni du texte ni une image prise en charge.
- **La copie scp a échoué** (ou le message propre à scp) : une image distante n'a pas pu être copiée.
- **Pas de cible ssh pour {machine}** : Herdr ne sait pas joindre cette machine en SSH.

## Dépannage

- **« Ce fichier n'est plus disponible »** : le fichier a été renommé, déplacé ou supprimé depuis l'ouverture de la
  visionneuse. Le rouvrir depuis l'arborescence de fichiers.
- **« Fichier binaire · pas d'aperçu »** : les archives, fichiers compilés et autres formats binaires ne peuvent pas
  être affichés. Les ouvrir avec leur propre application (menu du clic droit de l'arbre, ou **o** dans l'aperçu de
  l'arbre).
- **Un clic sur `chemin:ligne` n'ouvre rien, ou une autre application** : le fichier n'est pas à ce chemin depuis le
  dossier courant du terminal, souvent parce que le programme qui l'a affiché tournait dans un autre.
- **« La copie scp a échoué »** sur une image distante : vérifier que `ssh <machine>` fonctionne sans demande de mot de
  passe (connexion par clé).
- **Pour envoyer une erreur à quelqu'un** : **Copier l'erreur**, la petite icône au bout de sa ligne, la copie avec ses
  noms masqués ([fonctionnement](volchan-herd.fr.md#dépannage)).
- **Le fichier se termine par « … (fichier tronqué) »** : il dépasse 400 000 caractères ; l'ouvrir dans un éditeur pour
  voir la suite.
