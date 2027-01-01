# Projet GitHub

[English](gh-project.md)

Le panneau Projet GitHub affiche le projet GitHub (les tableaux de GitHub Projects) lié au dépôt
courant : le sprint en cours, le jalon ou l'avancement global, et les éléments bloqués, en cours ou
prêts, avec une carte de survol par élément. Un dépôt peut aussi avoir un [backlog privé](#onglet-privé), un fichier local
affiché dans son propre onglet, et un dossier sans git aussi. Le panneau n'apparaît que pour les dépôts qui ont un projet
ouvert, ou là où se trouve un tel fichier, et se replie dans le cas contraire.

![Le panneau Projet GitHub](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/gh-project-panel.png)

## Gestes principaux

| Geste | Effet |
|---|---|
| Survoler un élément | sa carte |
| Cliquer sur un élément | l'ouvrir sur GitHub |
| Cliquer sur **Privé** | afficher les tâches du backlog privé, pendant 5 minutes |
| Glisser le panneau par son en-tête | le passer dans l'autre colonne |
| Commande **Clavier dans le bloc Projet** | ↑ ↓ choisissent un élément, Entrée l'ouvre, Échap revient au terminal |

## Où le trouver

- **Le panneau Projet** : dans la colonne de droite de la disposition islands, sous Pull requests. Il peut être
  déplacé par son en-tête vers l'autre colonne latérale.
- Il suit le terminal courant : le dossier du pane actif de l'onglet actif (ou le dossier de l'espace), sur la machine de
  l'espace.
- Il s'affiche quand le dépôt est sur GitHub et a au moins un projet ouvert, ou quand l'accès à GitHub doit être
  réparé (pour le signaler), ou quand il y a un backlog privé. Sinon il se replie. Pour un dépôt déjà vu, il
  s'affiche ou se masque aussitôt.
  Tant qu'il ne s'est pas affiché depuis le démarrage de Herdr, Pull requests cherche un backlog privé, et vérifie sur
  GitHub (au plus toutes les 5 minutes par dépôt) si un projet a été lié depuis. Un dossier sans git où aucun backlog
  n'a été trouvé n'est regardé de nouveau qu'après 5 minutes.
- **La carte d'élément** : survoler un élément. La carte s'ouvre à côté du panneau.

## Prérequis

- **git** sur la machine de l'espace, et **Python 3** sur cette machine (`python3` ; `python` sous Windows).
- Le remote `origin` du dépôt sur github.com.
- La CLI GitHub connectée **avec la portée `read:project`** :

  ```sh
  gh auth login -h github.com -s read:project      # première connexion
  gh auth refresh -h github.com -s read:project    # déjà connecté : ajouter la portée
  ```

  **Connecter GitHub** dans la fenêtre Volchan's Herd lance la connexion avec cette portée.
- Un projet lié au dépôt sur GitHub (dans le dépôt, onglet **Projects**, **Link a project**).

Le backlog privé ne demande que git, sur la machine de l'espace, et un dossier sans git ne le demande même pas.

## Réglages

Pas de fenêtre de réglages. Les choix faits dans le panneau sont enregistrés dans
`~/.config/herdr-app/data/gh-project/config.json` :

| Réglage | Où | Par défaut |
|---------|----|------------|
| Projet affiché | menu du projet, par dépôt | le premier projet ouvert |
| Ce dépôt / Tout le projet | menu du périmètre, par dépôt | Ce dépôt |

## Fonctionnalités

### En-tête

- **Projet** et le titre du projet ; avec l'onglet **Privé** ou un menu à montrer, le titre passe sur la ligne sous l'en-tête.
- Le moment de la dernière lecture : « à l'instant », « 3 min », « 2 h » ; infobulle « Mis à jour à 14:32 ». En ambre
  quand la dernière actualisation a échoué, avec « Données de 14:32 · échec à 14:40 : … » dans l'infobulle.
  Quand le panneau est trop étroit pour l'afficher à côté de l'onglet **Privé**, il passe dans l'infobulle
  d'**Actualiser**.
- **Actualiser** (une icône d'activité pendant la lecture), puis, tout à droite, un bouton de lien pour ouvrir le projet
  sur GitHub (**Ouvrir le projet sur GitHub**).
- Le panneau lit le projet toutes les 2 minutes tant que la fenêtre est visible, et sur **Actualiser**.
- De retour sur un dépôt déjà lu, sa dernière réponse s'affiche dès que le dépôt est connu, avec son heure (à demi
  au-delà de 10 minutes), pendant la relecture. Seulement pour le même compte connecté ; en mémoire seulement. Les tâches
  privées ne sont jamais gardées ainsi.

### Choisir le projet et le périmètre

Une ligne sous l'en-tête porte les deux, chacun un menu qui se ferme d'un clic à côté :

- Quand le dépôt a plusieurs projets ouverts, le titre du projet ouvre leur liste. Le choix est conservé par dépôt.
- Quand le projet contient des éléments de plusieurs dépôts, **Ce dépôt** / **Tout le projet** est à droite, chacun avec
  son nombre d'éléments dans le menu. Le choix est conservé par dépôt.
- Avec un seul projet et un seul dépôt, il n'y a rien à choisir : aucun menu.

![La ligne du projet et du périmètre avec un jalon](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/gh-project-scope.png)

### La ligne au-dessus de la liste

Un encart avec une barre, le premier de ceux-ci que le projet a :

- **Le sprint** (un champ d'itération avec une itération en cours) : son titre, les éléments faits sur son total
  (« 9 / 14 faits ») et les jours restants, aujourd'hui compris (« 1 j restant » ; en ambre à 2 jours ou moins s'il
  reste du travail). Ses dates sont dans son infobulle. La barre est découpée en faits, en cours, bloqués, prêts et backlog.
  « +3 » après le compte : trois éléments sont entrés dans le sprint après son premier jour (un élément sorti puis remis
  compte à partir de son retour ; un élément reporté, à partir du jour du report). L'infobulle les nomme, et leur carte dit
  « ajouté le 22 déc. ».
- **Le jalon** (un champ à choix unique nommé Phase, Milestone ou Sprint, ou Jalon, Étape) : « Milestone Beta », sa
  position (« 2 sur 4 ») et les éléments faits dans ce jalon.
- Sinon **Avancement**, entre deux sprints aussi : les éléments faits sur le tout, avec la même barre que le sprint.

### Éléments

- Quand un statut s'appelle « To accept », « To validate », « À accepter », « À valider », « Recette » ou « UAT », ses
  éléments viennent en premier, sous ce nom (couleur d'accent), et comptent à part dans la barre ; ils sont listés où
  qu'ils soient, une pull request fusionnée aussi, et disent leur âge à partir de 3 jours. Sans un tel statut, rien ne
  change.
- Trois groupes avec un compteur : **BLOQUÉS** (rouge), **EN COURS** (ambre), **PRÊTS** (bleu). Les éléments terminés
  et le backlog ne sont pas listés.
- Pendant un sprint, un élément bloqué ou en cours hors de celui-ci est marqué **hors sprint**, et les éléments prêts hors
  du sprint sont seulement comptés, sous la liste.
- Un élément bloqué depuis 2 jours ou plus, ou en cours depuis 5 jours ou plus, dit depuis combien de temps, en ambre
  (« 6 j »). La date est celle où son statut a été choisi pour la dernière fois sur GitHub.
- Sous un élément bloqué, **attend #58 Relancer les webhooks** : le ticket ouvert qui le bloque sur GitHub (« Blocked
  by »), avec son dépôt quand c'en est un autre, et « +1 » pour un de plus. Sa carte les liste tous. Un ticket fermé, ou
  que `gh` ne peut pas lire, n'est pas dit ; avec un jeton qui ne peut pas lire les dépendances, le panneau s'affiche
  sans cette ligne, et ne les redemande qu'au redémarrage de Herdr.
- Répartition des statuts dans les groupes : un statut rouge ou nommé par exemple « Blocked » est bloqué ; « Done »,
  « Closed », « Completed », « Shipped », « Merged » (ou le dernier statut) est terminé ; du premier statut jaune ou
  orange, ou nommé par exemple « In progress », « Doing », « Review », jusqu'au statut terminé, c'est en cours ; avant
  cela, un statut bleu ou nommé par exemple « Ready » ou « Todo » est prêt ; le reste est du backlog. Les issues fermées et
  les pull requests fusionnées comptent comme terminées, sauf sous un statut à accepter.
- Une ligne par élément : un point à la couleur de son statut, le numéro (vide pour les brouillons), le titre (les
  brouillons sont estompés et en italique), et la première personne assignée (ou la valeur d'un champ nommé « Agent »),
  coupée quand elle est longue. Un clic l'ouvre sur GitHub.
- Quand tout est terminé : **Tout est fait**, ou **Tout est fait dans ce sprint**.
- Sous la liste, un lien vers le reste sur GitHub : « 2 prêts hors sprint, 6 en Backlog, sur GitHub » (les éléments sans
  statut sont comptés aussi). Dans un panneau de moins de 300 px, « 8 autres, sur GitHub » : le détail est dans son infobulle.
- Au-delà de six éléments prêts, cinq sont listés, puis **4 de plus**, qui liste le reste sur place. Le compteur reste
  celui de tout le groupe.
- Dans un panneau de moins de 300 px, une ligne laisse sa personne à la carte de l'élément.

### Carte d'élément

- Une icône de type (pull request, issue ou brouillon), le numéro ou « brouillon », le dépôt quand c'en est un autre, et
  « mis à jour il y a 3 h ».
- Le titre, puis chaque champ du projet dans l'ordre du projet (les valeurs à choix unique sous forme de pastilles
  colorées), ou seulement son statut (« sans statut »), et la personne quand aucun champ ne la nomme.
  Sous le statut, **Depuis** avec l'âge et la date, quand la ligne montre un âge.

![Une carte d'élément à côté du panneau, avec les champs du projet](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/gh-project-card.png)

### Clavier

La commande **Clavier dans le bloc Projet** de la palette donne le clavier au panneau, sur l'un ou l'autre onglet ;
aucune touche ne lui est attribuée par défaut (`gh-project.keys` dans `keys.json`). Sa bordure prend la couleur d'accent
et une ligne est allumée. ↑ ↓ passent d'une ligne à l'autre (Tab et Maj+Tab aussi), **N de plus** comprise, et Entrée
fait ce que fait un clic. Échap ferme un menu ouvert, puis rend le clavier au terminal. Un clic ailleurs le reprend
aussi. Un clic dans le panneau ne le lui donne jamais.

### Onglet Privé

Pour ce qui ne doit pas être sur GitHub : des tâches gardées dans le fichier `.claude/backlog.md`, à la racine du dépôt. Dans
un worktree sans ce fichier, celui du clone principal est lu. Dans un dossier sans dépôt git, c'est le dossier du terminal
lui-même qui est lu : `.claude/backlog.md`, sinon `backlog.md`. Les dossiers parents ne sont pas fouillés. Un dossier qui
contient un `.git`, ou qui est sous un dossier qui en contient un, compte toujours comme un dépôt, même quand git manque ou
refuse de l'ouvrir (autre propriétaire, dépôt abîmé) : `backlog.md` n'y est pas lu. Avec ce fichier, l'en-tête affiche
**GitHub** et **Privé**, avec le nombre de réponses attendues, rien à zéro (**Privé** seul sans projet GitHub) ; sans lui,
rien ne change.

![L'onglet GitHub avec le chiffre sur Privé, et l'onglet Privé](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/gh-project-private.png)

- **Avec un projet GitHub, rien de privé ne s'affiche tout seul** : le panneau s'ouvre sur GitHub, avec ce chiffre
  seulement. Un clic sur **Privé** affiche les tâches. Le panneau revient sur GitHub après 5 minutes, avec un autre espace
  ou un autre dossier, quand il est fermé, et au redémarrage de Herdr.
- **Sur cette machine seulement**, ou **Sur build-box seulement** pour un espace d'une autre machine : le fichier est lu là-bas.
- **Réponse attendue** en premier, avec la question : les tâches de `you` en `todo` ou sans état, et les tâches `blocked` dont le texte
  commence par `your` ou `user:`. Puis les tâches **bloquées** avec la raison, **en cours** (ou en relecture) et **prêtes**,
  puis le nombre de tâches terminées. 100 tâches au plus sont listées.
- **L'objectif**, au-dessus de la liste, quand la première rubrique `##` du fichier est `Next version: <objectif>` ou
  `Sprint: <objectif>` : l'objectif et ce qui reste dans cette rubrique (« reste 7 »). Un objectif long est coupé,
  jamais le compte ; la ligne entière est dans son infobulle. Sans objectif, la ligne dit « Version suivante » ou
  « Sprint ». Aucune ligne pour une autre première rubrique, ou quand tout est fait.
- Au-delà de six tâches prêtes, cinq puis **N de plus**, comme dans l'onglet GitHub.
- Une tâche qui traîne dit depuis combien de temps, en ambre : en cours depuis 2 jours ou plus, en relecture depuis 1, en
  attente d'une réponse depuis 3 (« 3 j+ » ; sa carte dit « au moins 3 j »). Le fichier n'a pas de dates : le panneau
  compte depuis qu'il a vu la tâche ainsi. L'âge est donc un minimum, plus court si Herdr était fermé. Une tâche sans id,
  ou dont l'id sert deux fois, n'en a pas.
- Un agent long est coupé dans sa ligne. Dans un panneau de moins de 300 px, une ligne laisse son numéro de ticket et son
  agent à la carte de la tâche ; `you` reste.
- Survoler une tâche : sa carte, avec le titre entier, le texte entre parenthèses et la ligne dans le fichier. Cliquer
  dessus : le fichier s'ouvre à côté du terminal. Cliquer sur son numéro (`#212`) : le ticket s'ouvre sur GitHub.
- **Sans projet GitHub**, les tâches s'affichent tout de suite et restent, avec **Privé** seul dans l'en-tête. Un clic dessus
  les masque, avant un partage d'écran par exemple : elles restent masquées jusqu'à un autre clic, ou un autre espace ou
  dossier. Pendant que GitHub charge, ou s'il ne peut pas être lu avant d'avoir répondu une fois, les tâches restent masquées
  jusqu'à un clic. Un projet lié plus tard ramène les deux onglets, sur GitHub.
- Il fonctionne pendant que GitHub charge, limite les requêtes ou est déconnecté.
- Le fichier est relu toutes les 5 secondes, toutes les 30 secondes sur une autre machine.

Une tâche par ligne, avec sa case :

```markdown
## Next version: The spring shop opens
- [ ] S4 Refund the orders charged twice (#212) — build — doing (next: the refund list)
- [ ] S7 Prices of the spring range — copy — blocked (waiting for the supplier's list)
- [ ] S8 Names for the summer range — you — todo (choose: flowers or cities)
- [x] S1 Choose the packaging — copy — done
```

`- [ ] <id> <titre> (#n) — <agent> — <état> (<texte>)`

- Seul le titre est obligatoire. Les parties sont séparées par ` — ` ou ` -- ` (` - ` aussi, devant un état reconnu) : un titre
  ne contient donc ni ` — ` ni ` -- `.
- **id** : court, unique et jamais réutilisé : `S4`, ou la clé d'un ticket (`PROJECT-12`, `#41`).
- **(#n)** : le ticket public, un seul, à la fin du titre.
- **agent** : un nom, celui qui agit ensuite ; `you` désigne la personne, `-` personne. Devant un état,
  plusieurs noms sont lus aussi : `build, copy`.
- **état** : `todo`, `doing`, `review`, `blocked` ou `done`. Sans état reconnu, la tâche est prête. Une tâche terminée a sa case
  cochée et dit `done` ; l'un des deux suffit.
- **(texte)** : après tout état, affiché dans la carte. Obligatoire après `blocked`, qui dit pourquoi, et sur une ligne pour
  `you` : quoi faire (`choose: …`, `try: …`). Quand une autre tâche bloque, il commence par `after <id>:`.
- Les titres (hors la première rubrique `##`, ci-dessus), les notes, les blocs de code et les commentaires sont laissés de
  côté.
- **2 lignes à corriger** compte les lignes avec une case qui ne peuvent pas être lues et les tâches non terminées en défaut,
  signalé en ambre sous la tâche et dans sa carte : état inconnu, texte absent là où il est obligatoire, id en double,
  `after <id>:` alors que cette tâche est terminée. Un clic sur ce compte ouvre le fichier. Une tâche terminée n'est jamais
  comptée.
- 1 Mo au plus : au-delà, le panneau le dit et ne lit rien.

**Ce qui est lu et envoyé** : le fichier est seulement lu, jamais modifié. Rien de son contenu ne part vers GitHub, un journal ou
un autre programme. Les choix enregistrés gardent que le panneau s'affiche pour le dépôt, comme avec un projet. Pour dire
depuis quand une tâche attend, le panneau garde aussi, sur cette machine, une empreinte de son id, son état et la date où il
l'a vue ainsi (`data/gh-project/ages/config.json`) : jamais son titre ni son texte. Une tâche terminée en sort, et toutes
quand le fichier n'est plus là. git dit s'il suit ou ignore le fichier. Un clic sur le numéro d'une tâche ouvre cette page
publique, rien de plus.

**Ce fichier peut partir dans un commit** (ambre, avec un triangle dans l'onglet ; jamais pour un dossier sans git) : git suit le
fichier, ne l'ignore pas, ou ne peut pas le dire. Pour l'ignorer dans ce clone seulement, depuis son dossier :

```sh
echo .claude/backlog.md >> "$(git rev-parse --git-common-dir)/info/exclude"
git rm --cached .claude/backlog.md      # seulement si git le suit : le fichier reste ici
```

Ce qui a déjà été poussé reste sur le dépôt distant.

## Dépannage

- **Accès aux projets GitHub requis** (ambre) : `gh` est connecté sans la portée `read:project`. La carte affiche la
  commande `gh auth refresh -h github.com -s read:project` et **Copier la commande**. La lancer dans un terminal,
  accepter dans le navigateur, puis cliquer sur **Actualiser**.

  ![La carte « Accès aux projets GitHub requis », et la carte « GitHub déconnecté »](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/gh-project-scope-missing.png)
- **GitHub déconnecté** (ambre) : « gh n'est plus connecté à GitHub sur cette machine : le reconnecter, puis
  actualiser. » **Se reconnecter** ouvre un terminal en bas de la fenêtre avec la commande de connexion.
- **GitHub limite les requêtes** (ambre) : « Nouvel essai automatique toutes les 2 minutes, ou avec le bouton
  actualiser. » Quand des données étaient déjà affichées, elles restent et seule l'heure de l'en-tête passe en ambre.
- **Lecture du projet impossible** : GitHub, ou git sur la machine de l'espace, a renvoyé une erreur ; le message suit
  (le survoler pour lire le texte complet).
- **build-box ne répond pas** (ambre, dans Privé) : les dernières tâches lues restent, avec leur heure. Le prochain essai est
  automatique.
- **Lecture du backlog impossible** (rouge) : la raison suit, souvent les droits du fichier.
- **Pour envoyer une erreur à quelqu'un** : **Copier l'erreur**, sur sa carte, la copie avec ses noms masqués. Dans
  Privé, la copie ne contient jamais une tâche ni le texte du fichier ([fonctionnement](volchan-herd.fr.md#dépannage)).
- **Le panneau n'apparaît pas** : le dépôt n'est pas sur github.com, n'a aucun projet ouvert lié, ou le terminal actif
  est dans un autre dossier. Lier le projet au dépôt sur GitHub, puis changer de terminal ou actualiser Pull requests.
  Un projet lié pendant que le panneau est masqué apparaît tout seul en quelques minutes (avec le panneau Pull requests
  ouvert).
- **Le panneau n'apparaît pas pour un seul backlog privé** : replié, il ne redémarre que par Pull requests, dans un
  dépôt qui a un remote `origin` ou dans un dossier sans git. Passer une fois par un endroit qui l'affiche suffit : il suit
  ensuite tous les espaces. Dans un dossier sans git, le fichier est `.claude/backlog.md` ou `backlog.md`, dans le dossier
  même du terminal actif ; ajouté plus tard, il peut mettre 5 minutes à être vu.
- **Le panneau revient après avoir été masqué à la main** : au redémarrage de Herdr, ou après le passage par un dépôt
  sans projet ouvert ni backlog privé, il s'affiche de nouveau pour tout dépôt qui en a un. Pour s'en passer, le
  retirer dans Volchan's Herd, Mods.
- **Avancement au lieu du sprint** : le projet n'a pas de champ d'itération avec une itération en cours.
- **Un élément est dans le mauvais groupe** : les groupes viennent des noms et des couleurs des statuts (voir
  [Éléments](#éléments)). Renommer ou recolorer le statut dans les paramètres du projet sur GitHub.
