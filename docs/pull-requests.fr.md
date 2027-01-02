# Pull requests

[English](pull-requests.md)

Le panneau Pull requests liste les pull requests ouvertes du dépôt courant : celles de l'utilisateur et celles qui
attendent sa relecture. Il sert à suivre la CI et les relectures, puis à approuver ou fusionner. Il fonctionne avec
GitHub (`gh`) et Azure DevOps (`az`), sur cette machine ou une machine distante.

![Le panneau Pull requests](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/pull-requests-panel.png)

## Gestes principaux

| Geste | Effet |
|---|---|
| Survoler une ligne | checks, relecteurs, commentaires |
| Cliquer sur une ligne | l'ouvrir dans le navigateur |
| Boutons de la carte de survol | approuver, refuser, fusionner, auto-merge |
| Glisser le panneau par son en-tête | le déplacer |

## Où le trouver

- **Le panneau Pull requests** : dans la colonne de droite de la disposition islands, sous la saisie des temps et
  au-dessus du panneau Projet GitHub. Il peut être déplacé par son en-tête vers l'autre colonne latérale.
- Il suit le terminal courant : le dossier du pane actif de l'onglet actif (ou le dossier de l'espace), sur la machine de
  l'espace. Passer à un terminal d'un autre dépôt recharge la liste.
- **La carte de survol** : survoler un instant la ligne d'une pull request. La carte s'ouvre à gauche du panneau.

## Prérequis

- **git** sur la machine de l'espace, et **Python 3** sur cette machine (`python3` ; `python` sous Windows).
- Le remote `origin` du dépôt sur GitHub ou Azure DevOps.

**GitHub** : la CLI GitHub, connectée.

```sh
brew install gh                    # macOS ; Windows : winget install GitHub.cli ; Linux : voir cli.github.com
gh auth login -h github.com -s read:project
```

La fenêtre Volchan's Herd propose **Connecter GitHub** tant que `gh` n'est pas connecté ; elle exécute la même
commande dans un terminal en bas de la fenêtre. La portée `read:project` sert au panneau [Projet GitHub](gh-project.fr.md).

**Azure DevOps** : la CLI Azure avec son extension DevOps, connectée.

```sh
brew install azure-cli             # macOS ; Windows : winget install Microsoft.AzureCLI ; Linux : voir learn.microsoft.com/cli/azure
az extension add --name azure-devops
az login
```

Remotes reconnus : `git@ssh.dev.azure.com:v3/org/project/repo`, `https://dev.azure.com/org/project/_git/repo`
et `https://org.visualstudio.com/project/_git/repo`.

## Réglages

Il n'y a pas de fenêtre de réglages ; les choix faits dans le panneau sont enregistrés dans
`~/.config/herdr-app/data/pull-requests/config.json` :

| Réglage | Où | Par défaut |
|---------|----|------------|
| Méthode de merge par défaut | **Définir par défaut** dans une carte de survol | squash (ou la première méthode que le dépôt autorise quand squash ne l'est pas) |
| À relire : Assignées ou Toutes | le sélecteur du panneau, par espace | Toutes pour le propriétaire ou l'administrateur du dépôt, sinon Assignées |

## Fonctionnalités

### En-tête

- **Pull requests**, puis le dépôt (`owner/repo` sur GitHub, `project/repo` sur Azure DevOps). Au survol, le nom complet quand il est coupé.
- Le moment de la dernière lecture de la liste : « à l'instant », « il y a 3 min », « il y a 2 h ». Infobulle « Liste de
  14:32 ». En ambre quand la dernière actualisation a échoué, avec « · échec à 14:35 » dans l'infobulle.
- Un bouton d'actualisation (avec une icône d'activité pendant la lecture).
- Tout à droite, un bouton de lien (infobulle « Ouvrir le dépôt ») : la page du dépôt sur GitHub ou Azure DevOps, dans le
  navigateur choisi dans « Règles par dossier ».
- La liste est lue chaque minute tant que la fenêtre est visible, au clic sur le bouton d'actualisation, et après
  chaque action.
- De retour dans un dossier déjà lu sur cette machine, sa liste s'affiche aussitôt, avec son âge, pendant la relecture
  (à demi au-delà de 10 minutes). Tant que GitHub ou Azure DevOps n'a pas répondu, les boutons d'action sont grisés.
  Seulement pour le même `origin` et le même compte connecté ; gardée en mémoire seulement, 24 dossiers au plus.

### Mes PR

- **MES PR** avec un compteur. Vide : **Aucune PR ouverte**.

### À relire

- **À RELIRE** avec un compteur, et un sélecteur à droite :
  - **Assignées** : « Seulement les PR qui me sont assignées ou où ma relecture est demandée, pour cet espace » ;
  - **Toutes** : « Toutes les PR ouvertes du dépôt, pour cet espace ». La section s'appelle alors **AUTRES PR**.
  - Sans choix fait, **Toutes** s'affiche sur un dépôt du compte de l'utilisateur ou qu'il administre (organisations
    comprises), **Assignées** ailleurs ou quand le droit ne peut pas être lu.
  - Le choix est conservé par espace.
- Les PR assignées à l'utilisateur (assigné GitHub) ou qui attendent sa relecture viennent en premier, puis les autres.
  Dans chaque groupe, par urgence : d'abord les nouveaux commits depuis le vote de l'utilisateur, puis les PR pas encore
  votées, puis celles en attente, refusées et approuvées.
- Vide : **Rien à relire**.

### Lignes

Une ligne par pull request. Un clic l'ouvre dans le navigateur.

- Une icône d'**état de la CI**, avec l'infobulle **CI validée**, **CI en échec**, **CI en cours**, **CI en file d'attente**,
  **CI expirée** ou **Pas de CI**.
- Le numéro (`#148`) et le titre. Les brouillons sont estompés et en italique.
- Des marques à droite, chacune avec une infobulle :

  | Marque | Signification |
  |--------|---------------|
  | triangle rouge | **Conflit avec la branche cible** |
  | bulle ambre et un nombre | « 2 commentaires non résolus » (Azure DevOps) |
  | icône de fusion en couleur d'accent (PR de l'utilisateur) | **Auto-merge actif** / **Auto-complete actif** |
  | pastille ambre **nouv.** | **Nouveaux commits depuis mon vote** |
  | œil ambre | **Ma relecture est demandée** |
  | icône de vote | PR de l'utilisateur : **Approuvée**, **Refusée**, **En attente**, **Relecture en attente** ; PR des autres : « Mon vote : approuvé », « Mon vote : refusé », « Mon vote : en attente de l'auteur » |
  | avatar rond (PR des autres) | l'initiale de l'auteur ; infobulle : l'auteur |

### La carte de survol

Elle s'ouvre après un court survol, reste ouverte tant que le pointeur est dessus, et se ferme quand le pointeur la
quitte ou que la liste défile.

- **En-tête** : sur une PR de l'utilisateur, un badge **Ma PR** et `#148 · feat/checkout-retry → main`. Sur celles des autres :
  l'auteur, le numéro et **Relecture demandée** (ambre) ou **PR d'un autre**.
- **Titre**, puis des pastilles : quand elle a été ouverte (« il y a 2 h »), **Auto-merge** / **Auto-complete**,
  **Conflit**, « 2 non résolus », **Brouillon**, et l'état de relecture (**Approuvée**, **En attente**, **Refusée**,
  **À approuver**, ou **Nouvelle relecture** quand la relecture de l'utilisateur est de nouveau demandée). « Auto-merge activé par alex »
  quand quelqu'un d'autre l'a activé.
- PR des autres : la branche et sa cible.
- **CI** : le résumé, puis une ligne par check avec son état (**Expirée** pour un build expiré). Un check avec un lien
  ouvre son build (**Ouvrir ce build**). Aucun check : **Aucun build**.
- **Relecteurs** : « 1/2 approuvé », puis chaque relecteur, **requis** ou **facultatif**, et son vote : approuvé, refusé,
  attend l'auteur, commenté, pas voté. Aucun relecteur : **Aucun relecteur**. Les relecteurs GitHub apparaissent
  toujours comme facultatifs.
- **Commentaires** (Azure DevOps, PR de l'utilisateur) : « 2 non résolus » et les trois premiers fils, auteur, texte et
  fichier.

![Carte de survol d'une pull request de l'utilisateur, à côté du panneau, avec checks, relecteurs et boutons de fusion](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/pull-requests-card-mine.png)

### Fusionner (PR de l'utilisateur, ou toute PR pour les administrateurs du dépôt)

Non proposé sur les brouillons.

- **Mode** : les méthodes de merge que le dépôt autorise : **Merge**, **Squash**, **Rebase**, et **Semi-linéaire**
  sur Azure DevOps. L'infobulle dit d'où vient la liste : « Modes autorisés par le dépôt », « Modes autorisés par la
  règle de main », ou « Aucune règle sur main : Azure accepte tous les modes ».
- **par défaut** à côté du mode choisi d'office, ou **Définir par défaut** pour faire du mode sélectionné le mode par
  défaut de toutes les PR.
- Quand l'auto-merge est actif, le sélecteur est remplacé par « Auto-merge en Squash ».
- Boutons :
  - **Auto-merge** (GitHub) / **Auto-complete** (Azure DevOps) : fusionne automatiquement une fois les checks et les
    relectures passés. Quand il est actif : **Annuler l'auto-merge** / **Annuler l'auto-complete**.
  - **Fusionner** (GitHub) / **Compléter** (Azure DevOps) : le premier clic le transforme en **Confirmer ?** rouge
    pendant 5 secondes ; le second clic fusionne. Il est désactivé, avec la raison en infobulle, quand « La CI est en
    échec », « La CI a expiré : la relancer », « La CI est en cours », « La CI attend de démarrer » ou « La PR n'est
    pas encore approuvée ».
  - Pendant l'exécution d'une action, son bouton affiche une icône d'activité.

![Le bouton rouge Confirmer ?, affiché avec l'auto-merge actif](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/pull-requests-confirm.png)

### Voter (PR des autres)

- **Mon vote** : approuvé, refusé, en attente de l'auteur, ou pas encore voté.
- **Approuver** (vert), **Refuser** (rouge ; sur GitHub, cela demande des changements), **Retirer mon vote** (Azure
  DevOps uniquement).
- Si la PR a reçu de nouveaux commits depuis l'affichage de la carte, le vote est refusé : « La PR a reçu de nouveaux
  commits depuis l'affichage : actualiser puis la relire ».
- Une action qui échoue affiche sa raison en rouge sous les boutons. Une action réussie met à jour la ligne aussitôt,
  puis la liste est relue.
- Une action (vote ou merge) sans réponse à temps (2 minutes au plus) : « Pas de réponse à temps : l'action a pu aboutir, la
  liste s'actualise ». Vérifier la liste avant de recommencer.

![Carte de survol d'une PR à relire, à côté du panneau, avec Approuver et Refuser](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/pull-requests-card-review.png)

### Branches fusionnées en squash

Avec ce mod installé, le [nettoyage des branches](branch-cleanup.fr.md) demande les 200 dernières pull requests
fusionnées du dépôt : une branche locale dont la pull request a été fusionnée avec le même dernier commit compte comme
sûre, même après une fusion en squash.

## Dépannage

- **Pas de dossier** : le terminal actif n'a pas de dossier. **Pas de dépôt git** : son dossier n'est pas dans un dépôt
  git, ou le dépôt n'a pas de remote `origin`.
- **Dépôt distant non reconnu (GitHub ou Azure DevOps attendu)** : `origin` pointe vers un autre hôte.
- **gh non connecté : gh auth login** : lancer `gh auth login -h github.com -s read:project` (ou **Connecter GitHub**
  dans la fenêtre Volchan's Herd), puis actualiser.
- **az non connecté : az login** : lancer `az login`, puis actualiser. Vérifier aussi
  `az extension add --name azure-devops`.
- **gh introuvable** / **az introuvable** : installer la CLI (voir [Prérequis](#prérequis)). Sous macOS, Herdr trouve
  les outils installés avec Homebrew.
- **Nom de dépôt à risque avec ce az sous Windows** : le nom contient un caractère comme `&`, et ce `az` ne démarre que
  par `cmd`. Le réinstaller avec `winget install Microsoft.AzureCLI`.
- **Actualisation impossible** (ambre) : « Pas de réseau : gh ne joint pas le serveur » ou « gh a mis trop de temps à
  répondre : réessayer dans un moment » (ou `az`). La dernière liste reste en dessous et le panneau réessaie chaque minute.
- **GitHub en pause** (ambre) : « Limite d'API atteinte, nouvel essai automatique chaque minute. » GitHub limite le
  nombre de requêtes par heure. La dernière liste reste en dessous (« Liste affichée : il y a 5 min ») et le panneau
  reprend tout seul.

  ![La carte ambre « GitHub en pause » au-dessus de la dernière liste](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/pull-requests-rate-limit.png)

- **Actualisation impossible** (rouge) avec un message : la liste précédente reste en dessous et l'heure de l'en-tête
  passe en ambre. Cliquer sur le bouton d'actualisation après avoir corrigé la cause. Avec « Pas de réponse à
  temps », vérifier la connexion à la machine, puis actualiser.
- **Pour envoyer une erreur à quelqu'un** : **Copier l'erreur**, sur sa carte ou au bout de sa ligne, la copie avec
  ses noms masqués ([fonctionnement](volchan-herd.fr.md#dépannage)).
- **GitHub ne permet pas de retirer un vote** : seul Azure DevOps propose **Retirer mon vote**.
- **Aucune méthode de merge autorisée sur ce dépôt** / **Aucune stratégie de merge autorisée sur cette branche** : la
  règle du dépôt ou de la branche n'autorise aucune méthode que le panneau sait utiliser ; fusionner depuis le site web.
- **Fusionner** est grisé : le survoler pour voir la raison (CI en échec, en cours, expirée, ou PR pas encore
  approuvée). Activer **Auto-merge** pour fusionner dès que tout passe.
- **… tarde à répondre** (après 8 secondes) : les gros projets Azure DevOps mettent plus de temps la première fois.
  **Réessayer** relit. Avec une liste à l’écran, seul son âge passe en ambre.
