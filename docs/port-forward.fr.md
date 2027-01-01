# Ports redirigés

[English](port-forward.md)

Ports redirigés rend les serveurs web et autres ports ouverts sur les machines distantes accessibles sur cette
machine, à `localhost`, sans aucune commande. Il repère les ports que les programmes de l'utilisateur ouvrent sur chaque machine
connectée à Herdr, les redirige par ssh et les liste : un clic ouvre le port dans le navigateur. Les ports pris au hasard par
le système attendent dans une liste repliée.

![La carte Ports sous la carte DevPod : les ports redirigés en pastilles, les ports pris au hasard sur build-box dépliés avec l'un d'eux gardé par sa punaise, leur compteur replié sur staging, et le port 3000 de staging ouvert ici sur 3001](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/port-forward-card.png)

## Gestes principaux

| Geste | Effet |
|---|---|
| Cliquer sur un port | l'ouvrir dans le navigateur |
| Survoler un port | voir son adresse, ou pourquoi son numéro a changé |
| Cliquer sur le compteur en fin de ligne d'une machine | voir les ports pris au hasard sur cette machine |
| Cliquer sur une ligne de cette liste | rediriger le port, l'ouvrir et le garder ; recliquer pour ne plus le garder |
| Glisser la carte par son en-tête | la déplacer |

## Où le trouver

- **La carte Ports** : un îlot dans la colonne de gauche de la disposition islands, sous la carte DevPod. Elle
  grandit et rétrécit avec son contenu. La déplacer en la faisant glisser par son en-tête.
- Il n'y a ni fenêtre ni réglage : tout se passe dans la carte. Une notification dit seulement que des pages demandées par
  une machine ont été abandonnées.

## Prérequis

- **ssh** sur cette machine, dans `/usr/bin/ssh`, avec les connexions de contrôle (OpenSSH sous macOS et Linux ; sous
  Windows, le ssh de Git for Windows, pas l'OpenSSH de Windows).
- Des machines distantes ajoutées à Herdr (un workspace DevPod, un serveur…) et joignables avec une clé, sans demande
  de mot de passe : la redirection tourne en arrière-plan et ne peut pas en réclamer un. Tester avec :

  ```sh
  ssh -o BatchMode=yes <target> true
  ```

- Pour lister les ports, sur une machine Linux : `ss` (paquet `iproute2`, présent sur la plupart des systèmes), sinon
  `netstat -p` (paquet `net-tools`, ou un BusyBox compilé avec). Sur une machine macOS : `lsof` (fourni). Sur une
  machine Windows : PowerShell (fourni) et le `sh` de [Git pour Windows](https://git-scm.com/download/win), dans le PATH.

## Réglages

Aucun.

## Fonctionnalités

### Redirection automatique

- Toutes les 5 secondes, la carte interroge toutes les machines connectées en même temps (les machines temporaires sont
  écartées) : un serveur qui démarre ou s'arrête se voit en 5 secondes environ, et une machine lente ne retarde pas les
  autres.
- Une machine dont les ports ouverts n'ont pas changé le dit seulement, ce qui ne lui coûte presque rien. Sinon, et une
  fois par minute, elle liste les ports en écoute, et la carte garde :
  - les ports TCP à partir de 1024,
  - ouverts par des programmes lancés depuis un terminal Herdr sur cette machine (ses services et applications,
    Docker Desktop, éditeurs, AirPlay, démons système, restent à l'écart),
  - en écoute sur toutes les adresses ou sur `127.0.0.1` (les serveurs sur `::1` seul fonctionnent aussi, sous les trois
    systèmes).
- Les ports ouverts par Claude Code et les autres agents de code que Herdr connaît sont ignorés, pour que leurs
  serveurs internes n'apparaissent pas. Ceux de ssh (tunnels, redirections de cette carte sur une machine qui fait
  tourner Herdr) et du proxy ssh de DevPod aussi.
- Un serveur lancé autrement (une base de données démarrée par `docker compose`, un service système) n'est pas
  redirigé : le lancer depuis un terminal Herdr, ou le rediriger à la main avec `ssh -L`.
- Un port au numéro choisi est redirigé aussitôt. Un port pris au hasard par le système est seulement listé (voir
  [Ports pris au hasard](#ports-pris-au-hasard)).
- Chaque port redirigé garde son numéro sur cette machine quand c'est possible : `localhost:5173` atteint le port 5173 de
  la machine distante. Un port qui se ferme là-bas est libéré ici.
- Au plus 50 ports par machine sont redirigés à la fois.
- Une seule connexion ssh par machine transporte tous ses ports. Elle est vérifiée chaque minute (et après une redirection en
  échec) et relancée quand elle est tombée. Elle est fermée quand la machine quitte Herdr.

### La carte

- En-tête : **Ports** et un compteur, « 3 redirigés » (toutes machines confondues ; les ports pris au hasard et non gardés ne
  comptent pas).
- Une ligne par machine : son nom, une pastille par port redirigé (`:3000`, `:5173`), puis le nombre de ports pris au
  hasard, s'il y en a. Les noms longs sont coupés ; le survol affiche le nom complet.
- Le survol d'une pastille affiche `http://localhost:5173` ; un clic ouvre la page dans le navigateur.
- Les machines sans aucun port ne sont pas listées, sauf si leur connexion est coupée ou leurs ports illisibles.
- **Tunnel coupé** : le nom de la machine devient rouge avec la marque d'échec (un rond plein barré d'une croix), et son infobulle indique « {nom} · tunnel coupé ».
  La carte continue d'essayer.
- **Ports illisibles** : le nom de la machine devient rouge avec la marque d'échec, la raison est écrite sur sa ligne et le
  survol donne la phrase complète. Les ports déjà redirigés restent.
  - **Ports illisibles** : `ss`, `netstat` ou `lsof` manque sur la machine, ou PowerShell échoue sur une machine Windows.
  - **Git manquant** : une machine Windows n'a pas de `sh`, fourni par Git pour Windows.
  - **ssh manquant ici** : cette machine n'a pas `/usr/bin/ssh` (sous Windows, il vient avec Git pour Windows).
- **Port déplacé** : `:5173 → :5174` quand le port n'a pas pu garder son numéro ici (voir
  [Conflits de ports](#conflits-de-ports)).
- **Port rouge** : une pastille rouge avec la marque d'échec (`:3000`) quand aucun port local n'a pu le prendre. La carte
  réessaie toutes les 15 secondes.
- États vides, une fois toutes les machines lues : **Aucune machine distante** (aucune machine connectée), **Aucun port
  ouvert** (des machines sont connectées, aucune n’a de port à rediriger). Avant, des lignes fixes, puis après
  8 secondes **… tarde à répondre**.

![Trois états de la carte : les ports de staging illisibles (son nom en rouge, « Ports unreadable », son port redirigé reste), le tunnel de staging coupé (son nom en rouge avec la marque d'échec) et aucun port ouvert](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/port-forward-states.png)

### Ports pris au hasard

- Navigateurs de test, outils de compilation et serveurs internes demandent souvent au système n'importe quel port libre :
  ils vont et viennent par dizaines. Chaque système les prend dans une plage à lui, que la carte lit sur la machine : en
  général 32768 à 60999 sous Linux, 49152 à 65535 sous macOS et Windows (plage retenue aussi quand la lecture échoue). Les
  ports sous 10000 comptent toujours comme choisis.
- Ils ne sont pas redirigés. Une pastille à chevron, en fin de ligne de la machine, les compte ; un clic déplie la liste,
  une ligne par port avec son numéro et le nom de son programme. Une seule liste est dépliée à la fois, et elle défile
  au-delà de huit ports.
- Cliquer sur une ligne redirige le port, l'ouvre et le garde : il a alors sa pastille, et une punaise dans la liste.
  Cliquer sur la ligne à punaise ne le garde plus et arrête la redirection. Quand tous les ports de la liste sont gardés,
  la pastille montre une punaise.
- Un numéro gardé est mémorisé : le port est redirigé aussitôt la prochaine fois qu'il s'ouvre sur cette machine, même
  après un redémarrage de Herdr. Les 50 derniers numéros des 20 dernières machines sont dans
  `data/port-forward/seen.json` du dossier de l'application (`~/.config/herdr-app`) : des numéros et des noms de machines,
  rien d'autre.
- Deux sortes de ports sont redirigées sans clic : les pages de relecture de Plannotator, et un port dont la machine a
  annoncé l'adresse (voir [Ouvrir des pages depuis une machine distante](#ouvrir-des-pages-depuis-une-machine-distante)).
- Un serveur utile peut avoir un numéro de cette plage (50051 pour gRPC et 54321 pour Supabase, sous Linux) : cliquer une
  fois dessus.

### Conflits de ports

- Quand le numéro est déjà utilisé sur cette machine, le port passe sur un numéro libre : d'abord les 8 suivants, puis un
  port entre 20000 et 29999. Sa pastille montre les deux, `:5173 → :5174`, et un clic ouvre le bon. Le survol dit
  pourquoi : un programme de cette machine a ce numéro, une autre machine y est déjà redirigée, ou Windows le réserve (des
  plages entières vont à Hyper-V et WSL).
- Le programme qui a le numéro n'est jamais dérangé, même s'il n'écoute que sur `::1`.
- Le port garde son numéro local tant que son serveur tourne, et le reprend après un redémarrage s'il est encore libre.
- Une adresse écrite dans l'application désigne toujours le port distant : adresse de retour d'une connexion, origines
  autorisées par CORS, WebSocket de rechargement à port fixe. Si l'application déplacée fonctionne mal, libérer le numéro
  sur cette machine, ou démarrer le serveur distant sur un autre port.

### Ouvrir des pages depuis une machine distante

- Une page de relecture de l'outil Plannotator s'ouvre toute seule dans le navigateur quand la machine vient de
  l'annoncer : avec le setup, Plannotator écrit l'adresse de la page dans la file décrite plus bas. La page s'ouvre alors
  si un programme nommé `plannotator` écoute sur ce port précis dans les 30 secondes, une fois par annonce. Une relecture
  que rien n'a annoncée reste une pastille à cliquer.
- Chaque relecture prend un port libre. Quand ce port est déjà utilisé sur cette machine, la page s'ouvre sur celui où il est
  passé.
- Un programme qui a quitté son terminal (le serveur de Plannotator, un agent en arrière-plan) est quand même trouvé sous
  Linux et macOS, grâce au terminal d'où il vient. Sur une machine Windows, seuls les programmes encore sous le core de
  Herdr sont trouvés.
- Une machine distante peut demander à cette machine d'ouvrir une page https : écrire
  l'adresse seule sur sa ligne dans `~/.local/state/herdr/open-urls` sur la machine distante. La carte lit le fichier
  toutes les 5 secondes, puis le vide. Le setup s'en sert pour que les liens de Claude Code, de `gh` ou d'un autre
  programme sur une machine distante s'ouvrent dans le navigateur de cette machine.
  - **Un artifact Claude** (`https://claude.ai/artifact/…`, sans rien après son identifiant) s'ouvre tout seul, une fois.
    S'il attendait dans le fichier que cette machine se connecte, il demande d'abord, comme les pages ci-dessous. Trois
    pages par minute au plus s'ouvrent toutes seules pour chaque machine, relectures comprises : au-delà, un artifact
    demande aussi, et une relecture reste une pastille.
  - **Toute autre page https** (celle de GitHub avec `gh pr view --web`, une page de connexion ou d'autorisation) attend dans
    la carte : « build-box demande à ouvrir cette page », le dossier d'où elle vient, le site seul sur sa ligne, l'adresse
    complète (une longue défile, et s'estompe en bas pour dire qu'elle continue), puis **Ouvrir** ou **Ignorer**. Lire
    d'abord le site, surtout sa fin : `github.com.example.net` appartient à `example.net`. Écrit avec des lettres qui en
    imitent d'autres, il s'affiche `xn--…`. N'ouvrir qu'une page attendue : n'importe quel programme de la machine
    distante peut faire la demande. Une seule carte s'affiche à la fois, la plus ancienne d'abord, avec « 1/3 » quand
    d'autres attendent : la suivante arrive une fois la réponse donnée. Trois pages au plus par machine attendent à la
    fois ; les suivantes sont abandonnées, et une notification le dit. **Ouvrir** et **Ignorer** n'acceptent aucun clic
    pendant un court instant après l'affichage d'une page ou une réponse : un double clic ne répond donc jamais à la suivante.
  - Les autres adresses sont ignorées (`http:`, ou plus de 2048 caractères), comme celles qui cachent leur vrai chemin
    derrière `..` ou leur site derrière un `utilisateur@`. Le setup retire ces deux derniers avant d'envoyer une page.
- Une page s'ouvre sur une seule machine. Quand Herdr tourne aussi sur la machine dont un terminal la demande, elle va à la
  dernière utilisée : cette machine, si son propre clavier ou sa souris ont servi depuis que le Herdr de l'autre a été au
  premier plan sur un de ses espaces, sinon l'autre. Une fenêtre laissée au premier plan sur un tel espace compte comme
  utilisée, sauf pendant une minute après un geste au clavier ou à la souris de la machine qui demande : la page s'ouvre
  alors sur celle-ci. Tant que l'autre machine a un setup plus ancien, seule cette minute compte. Linux ne dit pas quand il
  a servi pour la dernière fois : ses pages vont toujours à l'autre machine.
- Quand plusieurs Herdr sont connectés à la même machine, celui qui a été le dernier au premier plan sur ses espaces prend
  la page.
- Une page que l'autre machine ne prend pas dans les 30 secondes (son Herdr a été fermé) s'ouvre sur la machine qui l'a
  demandée, si Herdr y tourne ; sinon elle attend dans le fichier. Le terminal affiche l'adresse de chaque page envoyée, à
  ouvrir à la main si rien ne vient.
  Seuls les liens `http` et `https` s'ouvrent ainsi : un fichier ou une adresse e-mail (`file:`, `mailto:`) n'est ni ouvert
  ni envoyé, et le terminal l'affiche.

## Dépannage

- **Aucune machine distante** : aucune machine n'est connectée dans Herdr. Ouvrir un espace sur une machine distante (ou
  démarrer son workspace DevPod).
- **Un serveur manque** : il écoute peut-être sur un port pris au hasard : déplier le compteur en fin de ligne de sa
  machine.
- **Aucun port ouvert** : rien n'écoute sur la machine, ou seulement sur des ports sous 1024, sur une autre adresse que
  `127.0.0.1`, ou pour un autre utilisateur. Un serveur de développement lié à une adresse du réseau de la machine (par
  exemple `10.0.0.5`) est aussi ignoré : le démarrer sur `0.0.0.0` ou `127.0.0.1`.
- **Une machine en rouge, tunnel coupé** : la connexion ssh a échoué. Lancer `ssh -o BatchMode=yes <target> true` dans
  un terminal de cette machine ; la commande doit réussir sans rien demander. Un workspace DevPod arrêté est injoignable : le
  démarrer.
- **Une pastille de port rouge** : aucun port local n'a pu le prendre : ni son numéro, ni les 8 suivants, ni quelques-uns
  pris entre 20000 et 29999. La carte réessaie toutes les 15 secondes.
- **Une machine en rouge, « Ports illisibles »** : installer `ss` (`iproute2`) ou `netstat` (`net-tools`) sur
  cette machine Linux ; le `netstat` d'un BusyBox sans `-p` ne peut pas dire quel utilisateur a ouvert un port.
- **« Git manquant »** (sur la machine Windows distante) ou **« ssh manquant ici »** (sur cette machine) : y installer Git
  pour Windows. Si le message reste, `sh` n'est pas dans le PATH avec lequel Herdr a démarré : y ajouter le dossier `bin`
  de Git, puis redémarrer la machine concernée. Sur cette machine, `ls /usr/bin/ssh` dans Git Bash doit trouver ssh.
