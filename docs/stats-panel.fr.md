# Stats machine

[English](stats-panel.md)

Stats machine affiche en direct l'utilisation du CPU, de la mémoire et du disque de la machine sur laquelle tourne
l'espace actif, cette machine ou une machine distante, sous forme de trois petites jauges en haut de la fenêtre. Le
survol ouvre une carte détaillée : température, ventilateurs, GPU, réseau, batterie et processus les plus gourmands,
avec une courbe CPU sur 5 minutes. Quand les outils qui lisent les températures et les ventilateurs manquent, le mod
propose de les installer.

![La barre Stats machine avec sa carte de survol](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/stats-panel-card.png)

## Gestes principaux

| Geste | Effet |
|---|---|
| Survoler la barre | la carte détaillée |
| Engrenage de la carte | choisir les métriques |
| Cliquer sur l'IP locale | la copier |

## Où le trouver

- **La barre de stats** : un îlot en haut de la colonne de gauche de la disposition en îlots, au-dessus de l'îlot
  Fichiers.
- **La carte de survol** : survoler la barre ; la carte se déploie en dessous.
- **Métriques affichées** : l'engrenage dans l'en-tête de la carte de survol, ou **Réglages** sur Stats machine dans
  **Volchan's Herd › Mods** (les réglages de cette machine, même quand le bloc des stats est masqué ; le lien
  **Volchan's Herd** de l'en-tête y ramène).
- **Installer les capteurs** : ne s'ouvre jamais d'elle-même. Elle s'ouvre depuis les boutons **Installer** de
  Métriques affichées et depuis **Installer les capteurs** dans la fenêtre Volchan's Herd (Aperçu, tant qu'un outil
  de capteur manque).

La barre suit l'espace actif : après le passage à un espace d'une autre machine, elle lit aussitôt cette machine.

## Prérequis

Rien n'est obligatoire : le CPU, la mémoire, le disque, le réseau, la batterie et les processus sont lus avec les
outils propres du système sous macOS, Linux et Windows, en local ou sur une machine distante.

Les températures, les ventilateurs et certains détails du GPU demandent des outils supplémentaires :

| Système | Outil | Ce qu'il apporte | Installation |
|---------|-------|------------------|--------------|
| macOS (Apple Silicon) | macmon | température CPU et GPU, usage GPU, puissance. Sans sudo | `brew install macmon` |
| macOS | iSMC | ventilateurs, températures (la température CPU sur les Mac Intel), détails de la batterie. Sans sudo | `brew tap dkorunic/tap && brew trust --formula dkorunic/tap/ismc && brew install --formula dkorunic/tap/ismc` |
| Linux | lm-sensors | température CPU et ventilateurs | `sudo apt install -y lm-sensors && sudo sensors-detect --auto` (`dnf install lm_sensors` / `pacman -S lm_sensors` ailleurs) |
| Windows (x64) | LibreHardwareMonitor | températures et ventilateurs ; doit tourner en administrateur | `winget install LibreHardwareMonitor.LibreHardwareMonitor` (puis le lancer en administrateur) |
| Linux, Windows | Pilote NVIDIA (`nvidia-smi`) | usage du GPU, mémoire vidéo et température | fourni avec le pilote |

Sous macOS, les outils viennent de Homebrew : l'installer d'abord depuis [brew.sh](https://brew.sh). La fenêtre
**Installer les capteurs** exécute ces commandes (voir plus bas).

Seul ce qui peut marcher sur la machine est proposé. La barre lit une fois l'architecture de la machine et si c'est une
machine virtuelle ou un conteneur, puis :

- Mac Intel : pas de macmon (réservé à Apple Silicon) ; iSMC lit la température CPU et les ventilateurs.
- Machine virtuelle, VPS ou conteneur (`systemd-detect-virt`, l'indicateur d'hyperviseur du CPU, `/.dockerenv`,
  `/run/.containerenv`, un modèle de machine virtuelle sous Windows) : aucun capteur matériel à lire, donc rien n'est
  proposé ; température et ventilateurs indiquent « machine virtuelle : aucun capteur matériel » (ou « conteneur : … »).
- Carte ARM sous Linux (Raspberry Pi…) : la température vient des zones thermiques du système ; lm-sensors n'est pas
  proposé.
- Linux sans gestionnaire de paquets (micrologiciel de NAS) : aucune commande, la carte indique que lm-sensors ne peut
  pas s'installer.
- Windows sur ARM : pas de version de LibreHardwareMonitor, il n'est donc pas proposé.

## Réglages

| Réglage | Où | Par défaut |
|---------|----|------------|
| Métriques affichées | Métriques affichées, par machine | toutes actives sauf **IP publique** |
| Fréquence de lecture | Métriques affichées, par machine | 2 s |
| Ligne des capteurs dans Volchan's Herd | **Masquer de l'Aperçu** dans Installer les capteurs | affichée tant qu'un outil manque |

Les réglages sont conservés dans l'état partagé de Herdr (`~/.config/herdr-app/shared.json`, clés `stats.metrics` et
`stats.sensors`).

## Fonctionnalités

### La barre de stats

- Jusqu'à trois jauges, chacune une icône, une fine barre et un pourcentage : **CPU** (vert), **Mémoire** (accent),
  **Disque** (le disque système). Une métrique désactivée dans les réglages disparaît de la barre.
- Les couleurs avertissent : ambre à partir de 80 %, rouge à partir de 95 % (la valeur devient rouge aussi).
- Une icône de serveur à gauche signifie que l'espace actif est sur une machine distante.
- Pendant l'arrivée de la première lecture d'une machine, ses jauges sont vides.
- De retour sur une machine déjà lue, sa dernière lecture s'affiche aussitôt ; de plus de 10 secondes, elle est à demi
  jusqu'à la suivante, et sa carte dit son âge.
- La bordure s'allume au survol.
- La lecture se fait toutes les 2 secondes par défaut (de 1 à 5 s, voir [Réglages](#réglages)) et se met en pause quand la
  fenêtre Herdr est masquée.

### La carte de survol

- **En-tête** : icône de serveur (machines distantes), le nom de la machine (**Cette machine** pour celle où tourne Herdr), son système
  (« mac · macOS 15.2 », « Ubuntu 24.04 »), la durée d'activité (« actif 2 j 9 h ») et un engrenage (**Métriques
  affichées**).
- **CPU** : nombre de cœurs et charge (« 12 cœurs · charge 2,29 »), température CPU (« 52 °C », ambre à partir de
  80 °C, rouge à partir de 95 °C), vitesse des ventilateurs en tr/min, le pourcentage, et une courbe des 5 dernières
  minutes.
- **GPU** : nom (« mémoire unifiée » sur les puces Apple ; mémoire vidéo « 3,1 / 12 Go » et température sur NVIDIA),
  usage et une barre.
- **Mémoire** : « 21,8 / 32 Go », swap (« swap 1,6 Go »), une barre.
- **Disque** : « 706 / 994 Go », « 288 Go libres », une barre. Une machine à plusieurs disques a une ligne
  par disque, à son nom (« C: », « D: » sous Windows, le nom du volume sur macOS, le point de montage sous Linux),
  le disque système en premier. Sont lus : les disques fixes de Windows, le volume de données du Mac et les disques
  sous /Volumes (sans images disque ni sauvegardes), les périphériques de bloc Linux (sans partition de démarrage,
  snaps ni systèmes de fichiers virtuels).
- **Réseau** : type de connexion (Wi-Fi, Ethernet ou nom d'interface), l'IP locale dans une pastille de couleur
  d'accent (un clic la copie), débits descendant et montant avec une courbe, et une ligne avec l'IP publique et le
  temps de ping quand ces métriques sont actives (« IP publique 203.0.113.7 · ping 17 ms »).
- **Batterie** : « sur batterie · 7 h 32 · 246 cycles », « en charge » ou « sur secteur », et le niveau.
- **Processus** : les 3 premiers par CPU, avec leur % CPU et leur mémoire.
- Une métrique activée mais illisible deux fois de suite garde une ligne, **non lu**, avec la raison en bulle d'aide
  (« LibreHardwareMonitor ne tourne pas », « nvidia-smi n'a pas répondu », « aucune réponse de 1.1.1.1 », « api.ipify.org
  n'a pas répondu »). Pas de ligne pour ce que la machine n'a pas : une batterie, un GPU, du swap, les capteurs d'une
  machine virtuelle. **CPU**, **Mémoire** ou **Réseau** désactivés, les détails qu'ils affichent (température,
  ventilateurs, swap, ping, IP publique) ont leur propre ligne.
- Sur une colonne étroite, la carte passe à une forme compacte (« sur 32 Go », « reste 7 h 32 », et seulement l'espace libre de chaque disque quand il y en a plusieurs), et le swap passe sur sa propre ligne.
- Les nombres suivent la langue (virgule décimale en français).

![Carte de survol : complète et compacte sur un Mac, un serveur Linux au-dessus des seuils, un PC Windows, et une machine qui ne répond pas](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/stats-panel-cards.png)

### Métriques affichées

La fenêtre s'applique à la machine de l'espace actif (aussi quand elle s'ouvre depuis Volchan's Herd) ; chaque machine
garde ses propres choix. La ligne sous le titre compte les métriques actives (« 8 métriques actives sur 12 »), puis
affiche « Appliqué, déjà actif » quelques secondes après un changement. Chaque changement est enregistré aussitôt.

- **Métriques** : douze lignes sur deux colonnes, chacune avec son interrupteur à droite :

  | Métrique | Détail |
  |----------|--------|
  | **CPU** | %, cœurs, charge, courbe |
  | **Température CPU** | lue par macmon, iSMC, lm-sensors ou le système |
  | **Ventilateurs** | lus par les mêmes outils |
  | **Mémoire** | utilisée / totale |
  | **Swap** | à côté de la mémoire |
  | **Disque** | par disque : utilisé / total, libre |
  | **Réseau** | débit, interface, IP locale |
  | **IP publique** | appelle api.ipify.org (toutes les 10 minutes, ou 1 minute après un échec) |
  | **Latence** | ping vers 1.1.1.1 |
  | **GPU** | usage, nom |
  | **Batterie** | niveau, reste, cycles |
  | **Processus** | les 3 premiers par CPU |

- Une métrique que la machine ne peut pas fournir est grisée avec la raison : « aucun GPU détecté », « aucune
  batterie », « aucun capteur », « pas de swap sur cette machine », « aucun ventilateur lisible », « vitesse non mesurée
  par la carte », « machine virtuelle : aucun capteur matériel », « conteneur : aucun capteur matériel », « pas de
  LibreHardwareMonitor pour Windows sur ARM », « aucun gestionnaire de paquets pour installer lm-sensors ».
- À droite du titre : la machine, son système, son architecture et « VM » ou « conteneur » le cas échéant
  (« vps-ubuntu · Ubuntu 24.04 · x86_64 · VM »).
- Une métrique dont l'outil manque le dit en ambre (« nécessite macmon », « nécessite iSMC », « nécessite
  lm-sensors », « nécessite LibreHardwareMonitor ») avec un bouton **Installer** (puis **Installation…**,
  **Installé** ou **Réessayer**). Une métrique dont l'outil ne répond pas donne aussi la raison en ambre
  (« LibreHardwareMonitor ne tourne pas »).
- Linux avec lm-sensors installé mais aucun capteur trouvé : **Détecter** relance la détection des capteurs
  (**Détection…**).
- **Lecture** › **Fréquence de lecture** : 1 s, 2 s, 3 s, 4 s ou 5 s, avec « une lecture prend 0,4 s sur cette machine ». Un intervalle
  plus court donne des courbes plus fines et une machine plus sollicitée.
- **Sortie** : la console d'installation (voir plus bas) pendant qu'un outil s'installe depuis cette fenêtre.
- Pied de fenêtre : **Échap pour fermer** et **Tout réactiver** (toutes les métriques sauf IP publique). Il n'y a
  pas de bouton Fermer.

![Métriques affichées pour un serveur Linux virtuel : température et ventilateurs grisés, aucun capteur matériel](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/stats-panel-settings.png)

### Installer les capteurs

Cette fenêtre s'ouvre seulement sur un clic (voir plus haut), jamais d'elle-même.
La ligne sous le titre donne l'état (« 2 outils manquants », « installation en cours », « tout est installé »,
« rien à installer », « Homebrew requis », « 1 en échec ») ; la machine, son système et son architecture
(« VM » ou « conteneur » le cas échéant) sont à droite du titre.

- **Outils** : une carte par outil avec ce qu'il apporte, la commande qu'il exécute, un indicateur quand il demande **sudo** ou
  **admin**, et une pastille d'état : **Installé**, **Manquant**, **En cours**, **Échec**, **Requis** (Homebrew),
  **Fourni par le pilote** (NVIDIA), **Non pris en charge** (l'outil ne peut pas marcher sur cette machine, avec la
  raison), **En attente**.
- Machine virtuelle ou conteneur : une seule carte **Machine virtuelle** (ou **Conteneur**), « Aucun capteur matériel à
  lire ici : aucun outil à installer », et aucun bouton d'installation.
- macOS sans Homebrew : une carte **Homebrew** dit qu'il est nécessaire et renvoie vers brew.sh ; le bouton principal
  devient **Ouvrir brew.sh**. Herdr n'installe pas Homebrew lui-même.
- Une note par système sous les cartes. Linux : le terminal s'ouvre sur la machine et sudo y demande le mot de passe ;
  sur un serveur virtuel, les capteurs manquent souvent même après l'installation. Windows : après l'installation,
  lancer LibreHardwareMonitor en administrateur et le laisser tourner.
- Boutons : **Masquer de l'Aperçu** (la ligne **Installer les capteurs** de Volchan's Herd devient une ligne discrète
  pour cette machine) et **Installer** (principal). Pendant l'exécution : **Installation…**. **Entrée** lance **Installer**, **Échap** ou le × ferme
  la fenêtre.
- **Sortie**, la console d'installation, s'affiche sous les outils : un onglet par outil avec son état, le nombre de lignes,
  **Copier** (puis **Copié**), et la sortie colorée, qui suit la fin sauf défilement vers le haut. Une ligne de résultat clôt
  chaque exécution (« macmon installé », « iSMC en échec (code 1) »).
  - Linux : quand sudo demande un mot de passe, un bandeau « sudo demande le mot de passe de devbox » affiche **Ouvrir le
    terminal**. Ce bouton ferme la fenêtre et montre le terminal de l'installation : y saisir le mot de passe, puis Entrée
    (rien ne s'affiche pendant la saisie). Le mot de passe ne passe jamais par Stats machine. Mot de passe erroné : sudo le
    redemande dans le terminal, et le bandeau dit « Mot de passe refusé, le saisir à nouveau ». Le terminal peut ensuite
    être fermé, l'installation continue. Les questions de la détection des capteurs reçoivent une réponse automatique, et
    les pilotes trouvés sont chargés maintenant et à chaque démarrage (`/etc/modules-load.d/herdr-sensors.conf`).
  - Windows : « Windows attend un accord : accepter la demande administrateur sur l'écran de devbox. »
- Les installations s'exécutent dans des terminaux Herdr en arrière-plan, tous les outils à la fois. La fenêtre peut
  être fermée : l'installation continue et la barre prend en compte les nouveaux capteurs à la fin.
- Une carte en échec dit « L'installation a échoué (code N). Le détail est dans la sortie ci-dessous. » ou « Le
  terminal s'est fermé avant la fin de l'installation. », avec **Réessayer**.

![Installer les capteurs sur un Mac : un outil en cours, un en échec avec Réessayer](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/stats-panel-sensors.png)

## Dépannage

- **La machine ne répond pas** (carte) et **sans réponse** (ambre, dans l'en-tête) : deux lectures de suite ont
  échoué. La carte indique « Dernière lecture il y a 2 min. Nouvel essai en cours. » (ou « Aucune lecture pour
  l'instant »). Vérifier que la machine distante est connectée dans Herdr ; pour un workspace DevPod, qu'il est démarré.
- **Pas de température ni de ventilateur** : l'outil de capteur manque (l'installer depuis Métriques affichées), ou la
  machine n'a pas de capteur lisible (jamais sur une machine virtuelle ni dans un conteneur : la fenêtre le dit au lieu
  de proposer une installation). Sous Windows,
  LibreHardwareMonitor doit tourner en administrateur.
- **« nécessite lm-sensors » après l'installation** (Linux) : cliquer sur **Détecter**, ou lancer
  `sudo sensors-detect --auto` sur la machine.
- **L'installation a échoué** : ouvrir l'onglet de la console de l'outil et lire la sortie ; **Copier** la place dans
  le presse-papiers. Corriger la cause (réseau, verrou du gestionnaire de paquets, mot de passe) et cliquer sur
  **Réessayer**.
- **IP publique absente** : la métrique est désactivée par défaut ; activer **IP publique**. Elle nécessite `curl` et
  l'accès à api.ipify.org ; après un échec, nouvel essai une minute plus tard.
