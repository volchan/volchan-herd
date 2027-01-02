# Installation

[English](install.md)

Chaque étape de l'installation, pour les deux commandes du [README principal](../README.fr.md#installation).

## 1. Prérequis

Seulement git. Le dépôt est public : le cloner et le mettre à jour ne demandent aucun compte GitHub. L'installeur
ajoute le reste (Python, Herdr, la police). Un Herdr déjà là doit être en version 0.1.21 ou plus récente.

Les versions sont signées : les vérifier demande git 2.34 ou plus récent et `ssh-keygen`.

Les [règles de navigateur](volchan-herd.fr.md#règles-par-dossier) et l'ouverture des pages de Claude Code et de
Plannotator sur la machine devant vous demandent Node.js (`node`), que l'installeur n'ajoute pas, tout comme le
[hook des demandes d'autorisation de Claude Code](claude-accounts.fr.md#demandes-dautorisation). Sans lui, les liens
s'ouvrent dans le navigateur du système, et ces demandes restent dans leur terminal. S'il arrive après le setup, relancer
l'installeur : les pages de Claude Code et de Plannotator, et ce hook, en ont besoin.

## 2. Cloner et lancer l'installeur

**macOS / Linux**

```sh
git clone https://github.com/volchan/volchan-herd.git ~/volchan-herd
~/volchan-herd/install.sh
```

**Windows** (PowerShell)

```powershell
git clone https://github.com/volchan/volchan-herd.git $HOME\volchan-herd; powershell -ExecutionPolicy Bypass -File $HOME\volchan-herd\install.ps1
```

Pas de git sur Windows ? Lancer `winget install Git.Git`, puis ouvrir une nouvelle fenêtre PowerShell. Sur un PC
qui fait tourner un serveur SSH, Windows demande une fois une autorisation pendant l'installation, pour ajouter
la garde du core (étape 6 ci-dessous).

Un clone tout juste créé installe la version la plus récente de son [canal](#canaux), après vérification de sa
signature. Un clone qui a ses propres changements est installé tel quel. Là où le setup est déjà installé, un clone
tout juste créé le met à jour, et garde ses mods, ses réglages et son canal.

Garder le clone là où il est : les mises à jour passent par lui. Une archive ZIP du dépôt s'installe
aussi, mais ne peut pas être mise à jour.

## 3. Choisir la langue

La première étape demande **Langue / Language** : choisir avec les flèches, puis valider avec Entrée (la langue du
système est présélectionnée : le français sur un système en français, l'anglais sinon).
Ce choix fixe la langue de l'installeur et de chaque mod du setup, et il est conservé pour les mises à jour.
`--lang en` ou `--lang fr` saute la question.

## 4. Ce que fait l'installeur

1. Il installe ce qui manque : Herdr et herdr-core (scripts officiels de herdr.dev), git et Python 3 (sur Windows, Git
   for Windows apporte aussi `sh` et `bash` ; sur Linux, `apt-get`, `dnf`, `pacman` ou `zypper` les installe avec
   `ssh-keygen`, sans mettre à niveau le reste du système). Il faut Python 3.9 ou plus récent et Herdr 0.1.21 ou plus
   récent (`min_herdr` dans `setup/mods.json`) ; avec un Herdr plus ancien, il s'arrête et demande de le mettre à jour.
   Avec un Herdr plus récent que la version testée (`tested_herdr`), l'installation et la mise à jour le disent en une
   ligne et continuent. Le script de Herdr tourne tel que téléchargé : ce setup ne peut pas le vérifier. Installer
   d'abord Herdr à la main l'évite.
2. Il sauvegarde le dossier Herdr actuel (voir [Sauvegardes](../README.fr.md#sauvegardes-et-fichiers-personnels)). La première
   installation remplace `settings.json` et `keys.json` par ceux du setup et le signale ; les précédents restent dans
   cette sauvegarde.
3. Il télécharge les mods externes depuis leurs dépôts d'origine, une ligne par mod
   (`Téléchargement de islands-agents depuis github.com/…`), et leur applique les modifications du setup.
4. Il copie la base du setup, installe la police JetBrainsMono Nerd Font et passe Herdr sur la disposition islands.
5. Il applique les agents de code trouvés (Claude Code, Codex, Copilot, Cursor, Gemini, OpenCode, Pi), Claude Code
   comme principal quand il est là ; Volchan's Herd › Agents les change.
6. Sur Windows avec un serveur SSH (OpenSSH, service `sshd`) : il ajoute la [garde du core](#garde-du-core-sur-windows),
   avec une demande d'autorisation de Windows (UAC). Elle garde Herdr joignable après un redémarrage quand une autre
   machine se reconnecte la première. Refusée : l'installation continue sans elle ; voir
   [Dépannage](../README.fr.md#dépannage).

Il a besoin d'une connexion réseau. Hors ligne, ou quand la sauvegarde ne peut pas être écrite (disque plein), il s'arrête
avant de modifier quoi que ce soit. Une fois les fichiers en place, une police ou un plugin Claude Code impossible à
installer, ou un `settings.json` de Claude Code illisible (laissé tel quel), est signalé, et l'installation continue.

Pour essayer l'installeur sans toucher au vrai setup, `--home <dir>` installe dans un autre dossier : les réglages de
Claude Code, les profils shell et les tâches d'ouverture de session de Windows sont alors laissés tels quels, et une ligne
le dit.

Il se termine par un récapitulatif (`ok` pour ce qui est en place, `!` pour les fichiers remplacés), puis trois
lignes : la version installée, la suite (ouvrir Herdr : la fenêtre Volchan's Herd s'y ouvre une fois, pour choisir les mods) et le retour en
arrière (Volchan's Herd › Général › Désinstaller). Quand une étape demande une personne (un mot de passe, une
fenêtre système), il la décrit en une phrase, puis donne la commande à relancer.

## Canaux

Un canal dit quelles versions une installation reçoit.

| Canal | Reçoit |
|---|---|
| `stable` (par défaut) | les versions stables |
| `rc` | les versions candidates et les versions stables |
| `beta` | les bêtas, les versions candidates et les versions stables |
| `alpha` | toutes les versions |

À l'installation, ajouter `--channel` à l'installeur :

```sh
~/volchan-herd/install.sh --channel beta
```

```powershell
powershell -ExecutionPolicy Bypass -File $HOME\volchan-herd\install.ps1 --channel beta
```

Sur un setup déjà installé, le choisir dans [Volchan's Herd › Mises à jour](volchan-herd.fr.md#mises-à-jour) (**Canal**) :
les mises à jour sont aussitôt vérifiées à nouveau. Ou lancer cette commande depuis le clone (`python` sur Windows) ; la
prochaine mise à jour en tient compte :

```sh
python3 setup/configure.py --channel beta
```

Pour revenir au canal stable, y choisir **Stable**, ou lancer la même commande avec `stable`. L'installation garde sa
version jusqu'à la sortie d'une version stable plus élevée, sauf si on lui demande de
[revenir à une plus ancienne](#revenir-à-une-version).

Une mise à jour prend la version la plus élevée du canal. Elle n'est installée que si une clé connue l'a signée, sous
ce nom ; sinon l'installation reste telle qu'elle était ([détails](../SECURITY.fr.md#comment-les-versions-sont-protégées)).

## Revenir à une version

Une mise à jour ne revient jamais en arrière d'elle-même. Pour installer une version du canal suivi, plus ancienne ou plus
récente, la nommer :

```sh
python3 setup/configure.py --update --to 1.2.0
```

Elle est vérifiée comme toute mise à jour : signée par une clé connue, sous ce nom, jamais changée depuis. Le dossier Herdr
est d'abord sauvegardé. Les réglages, les mods et leurs données restent, et un fichier du setup modifié ici est fusionné avec
celui de l'ancienne version.

- **La limite** : `1.0.0-beta.3`. Les versions d'avant ne savent pas lire ce qu'une plus récente a écrit, et sont refusées :
  celles numérotées par date (`2026.…`) en font partie. Une version à venir peut relever cette limite, par exemple après une
  correction de sécurité grave.
- **Ce qui peut être perdu** : les réglages que seule la version récente connaît, et toutes les corrections faites depuis,
  sécurité comprise.
- **Un mod que l'ancienne version n'a pas** est retiré. Ses réglages et ses données sont gardés pour le jour où il revient,
  pas la place de son bloc. `python3 setup/configure.py --check --to 1.2.0` nomme ceux qui sont optionnels.
- **Un autre canal** : une version que le canal suivi ne reçoit pas est refusée. Ajouter `--channel beta`, par exemple, pour
  suivre celui qui l'a.

La prochaine `--update` sans `--to` reprend la version la plus récente.

## Quand une mise à jour échoue

Une mise à jour ou un retour en arrière qui échoue est annulé : la version installée est remise en place depuis la sauvegarde
faite d'abord, comme avant, dans le dossier Herdr et dans le clone. Si cela échoue aussi (disque plein), ou si la machine
s'arrête avant la fin (les fichiers copiés et, sauf pour un retour en arrière, les réglages de chaque compte Claude Code
écrits), la prochaine commande (`--update`, `--add`, `--remove`…) la remet d'abord en place ; le message nomme aussi la
sauvegarde. De même quand un autre programme retient `setup.json` : le message nomme ce fichier, à libérer avant la
prochaine commande. Ce qui a été écrit depuis dans `data/` ou par un mod reste. Un fichier du setup ou la disposition
modifiés depuis sont remis comme le reste, et la modification est d'abord copiée dans `data/changed-here.old-<date>`,
que nomment la commande et [Mises à jour](volchan-herd.fr.md#mises-à-jour).

- **Des fichiers modifiés ici en conflit** avec la nouvelle version ne sont pas un échec : rien n'a été modifié, et leur
  fusion [attend](volchan-herd.fr.md#conflits-locaux), même si des mods sont ajoutés entre-temps.
- **Une mise à jour depuis la `1.0.0-beta.2` ou avant** n'est pas annulée : la relancer, elle termine ce qui était commencé.

## Mêmes mods qu'une autre machine

Sur une deuxième machine, l'installeur peut reprendre les mods optionnels d'une machine qui a déjà le setup, et sa
langue. Copier le `setup.json` de cette machine (dans son dossier Herdr), puis le donner à l'installeur :

```sh
scp build-box:.config/herdr-app/setup.json ~/build-box.json
~/volchan-herd/install.sh --like ~/build-box.json
```

Nommée d'après la machine, la copie donne la première ligne : `Même sélection que sur build-box : …`. Il installe ensuite ces mods, sauf ceux que ce système ne fait
pas tourner (DevPod et Timesheet seulement sur macOS). Les agents sont ceux de cette machine, trouvés ici. Les autres
mods restent proposés dans Volchan's Herd. Une machine dont le setup est plus ancien que cette option est lue aussi,
d'après les mods décidés.
Sans copie, l'accueil de Volchan's Herd propose le même choix pour une machine que Herdr connaît déjà.

## Installer avec un agent

Donner ce dépôt à un agent de code (Claude Code, par exemple) et lui demander d'« installer ce setup ». Il suit
[INSTALL.fr.md](../INSTALL.fr.md), qui s'exécute sans question interactive et ne demande que ce que l'agent ne peut pas faire
lui-même.

## Garde du core sur Windows

Après un redémarrage, Herdr sur une autre machine peut se reconnecter en SSH avant toute ouverture de session et y
démarrer le core de Herdr, élevé et hors de la session du bureau ; Herdr sur le bureau ne peut alors plus l'atteindre
(« cannot access its pipe »).

À chaque ouverture de session, la tâche planifiée **Herdr core guard** (élevée) arrête un core qui tourne hors de la
session du bureau, puis, si aucun core ne tourne dans la session du bureau, lance **Herdr core start** (non élevée,
`bin/herdr-core-guard.ps1 -Start`), qui l'y démarre : les sessions se reprennent dès l'ouverture de session, sans ouvrir
Herdr d'abord. La tâche élevée ne lance que des programmes de Windows avec une commande écrite à l'installation : rien
du dossier Herdr, que le compte peut modifier, ne tourne élevé. Une ligne dans `%LOCALAPPDATA%\herdr-core\guard.log`
chaque fois qu'elle démarre le core. Les mises à jour ne demandent rien une fois les tâches en place (celles d'une
ancienne version sont remplacées une fois, avec une demande d'autorisation).

## Dépannage

`<clone>` désigne le dossier du clone. Sur Windows, utiliser `python`.

### « v2026.12.27.1 ne correspond pas à la branche publiée : mise à jour refusée. »

L'installation a sauté une version par laquelle les mises à jour doivent passer. Lancer :

```sh
git -C <clone> checkout -q v2026.12.27.1 && python3 <clone>/setup/configure.py --update
```

Dans Windows PowerShell, lancer les deux commandes l'une après l'autre, sans `&&`.

### Après une mise à jour coupée, `configure.py` n'affiche rien, ou s'arrête sur `SyntaxError` ou `JSONDecodeError`

La version ne change jamais, et `--update`, `--check` ou `--doctor` peuvent se terminer sans un mot, ou Python ne peut pas
ouvrir `configure.py`. La mise à jour a été coupée pendant le remplacement des fichiers de l'installeur : par une panne de
courant, ou par l'arrêt du programme pendant qu'une version plus ancienne (la 1.0.0-beta.4, par exemple) se mettait à jour.
Vérifier qu'aucune autre commande git ne tourne dans le clone, puis :

1. supprimer `<clone>/.git/index.lock` s'il est là ;
2. lancer `git -C <clone> checkout -f HEAD`. Cela efface tous les changements non commités faits dans le clone ;
3. lancer `python3 <clone>/setup/configure.py --update`.

### « Une mise à jour, ou git, travaille encore dans …/index.lock : relancer une fois que c'est fini. »

Une commande git en cours dans le clone tient ce fichier : un commit dont le message est encore ouvert dans un éditeur, par
exemple. La terminer, puis relancer la mise à jour. Le fichier laissé par un git arrêté est retiré tout seul, sauf si un autre
programme l'a ouvert, s'il appartient à un autre utilisateur (un git lancé avec `sudo`), ou si le système ne peut pas dire quels
programmes tournent : vérifier qu'aucune commande git ne tourne dans le clone, puis supprimer le fichier que le message nomme.

### « v… n'est pas signé par la clé de cette installation : mise à jour refusée. »

Cette version ne sait pas suivre un changement de clé. Relancer une fois les
[commandes d'installation](#2-cloner-et-lancer-linstalleur), sans `--channel` : mods, réglages et canal restent. Le setup
passe alors par le nouveau clone ; l'ancien dossier peut être supprimé.

### « ssh-keygen manque : il sert à vérifier la signature de v… »

Sous Windows, relancer l'installeur de Git for Windows et choisir « Use bundled OpenSSH » : seul le `ssh-keygen` fourni
avec Git sert, pas celui de Windows. Ailleurs, installer le client OpenSSH (`openssh-client` sur Debian et Ubuntu,
`openssh` pour les autres). Puis relancer la même commande. Rien n'a été modifié.

### « Non installé : … Un dossier de ce nom, qui n'est pas du setup, est déjà là (…) : le renommer, puis relancer »

Un dossier de `mods/` porte le nom d'un mod optionnel, et ce n'est pas le setup qui l'a mis là. Renommer le dossier
indiqué par le message, puis installer de nouveau le mod.

## Travailler sur le setup

Pour contribuer, partir d'un clone git, sur sa branche `main` (`git switch main`, puis `git pull`).
`python3 setup/configure.py --dev` installe le clone tel qu'il est sur le disque, puis copie chaque enregistrement dans
Herdr jusqu'à **Ctrl-C**. Les réglages, la disposition et les données du dossier Herdr restent. Pour garder un changement
fait dans Herdr sur un mod externe, lancer `python3 setup/configure.py --patch <mod>`. Les versions publiées ne
contiennent pas ces fichiers de développement. Voir [CONTRIBUTING.fr.md](https://github.com/volchan/volchan-herd/blob/main/CONTRIBUTING.fr.md).
