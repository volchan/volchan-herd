# Politique de sécurité

[English](SECURITY.md)

## Version prise en charge

Seule la **dernière version** de chaque [canal](docs/install.fr.md#canaux) reçoit des corrections. Les installations
vérifient seules les mises à jour toutes les 10 minutes : une correction leur arrive sous forme de nouvelle version ;
les anciennes versions ne sont pas corrigées.

## Signaler une vulnérabilité

La signaler en privé, jamais dans une issue, une discussion ou une pull request publique :

1. ouvrir l'onglet **Security** du dépôt, puis **Report a vulnerability**
   ([lien direct](https://github.com/volchan/volchan-herd/security/advisories/new)) : seul le mainteneur voit le signalement ;
2. préciser ce qui est touché (installeur, vérification des mises à jour, un mod, un script, la garde du core
   Windows…), la version du setup (`VERSION` dans le clone ou `"version"` dans `~/.config/herdr-app/setup.json`), le
   système, les étapes pour reproduire et l'impact ;
3. laisser de côté les vrais secrets (jetons, adresses d'agenda, noms de machines) : les décrire à la place.

Les signalements en français ou en anglais sont les bienvenus. C'est un projet personnel, maintenu au mieux : le
signalement reçoit une réponse, puis une correction dans une version ; l'avis est publié une fois les installations
corrigées, avec le nom de la personne qui l'a signalé, sauf avis contraire de sa part.

**Hors périmètre** : Herdr lui-même (à signaler au projet Herdr) et les mods externes (à signaler à leur origine,
listée dans [THIRD_PARTY.md](THIRD_PARTY.md) ; ici aussi quand les modifications du setup sont en cause).

## Comment les versions sont protégées

- Chaque version est un tag, `v…`, signé avec une des clés SSH du setup. Il ne contient que les fichiers nécessaires à une
  version.
- La signature couvre le nom de la version : une version signée publiée sous un autre nom, ou dans un autre canal, est
  refusée.
- À l'installation, les clés autorisées (`setup/allowed_signers`) sont gardées dans le dossier Herdr, et les mises à
  jour sont vérifiées avec elles. Une première installation n'a que la liste de son clone pour vérifier : elle fait
  confiance à GitHub et au compte du mainteneur. L'installation relancée depuis un nouveau clone, ou un dossier du setup
  remis en place, aussi, pour le code qui démarre ; les versions restent vérifiées avec les clés gardées.
- Une clé peut changer sans que personne n'ait rien à faire : chaque version nomme les clés des suivantes. Une installation
  qui a sauté des versions lit leurs listes dans l'ordre, et n'en prend une que d'une version signée par une clé qu'elle
  connaît déjà. Une version refusée ne change jamais les clés gardées.
- Une mise à jour est aussi refusée quand le tag n'est pas signé par une de ces clés, a changé depuis que ce clone l'a reçu,
  ou est plus ancien que la version installée (pas de retour en arrière ni de rejeu). Une mise à jour refusée laisse
  l'installation telle qu'elle était.
- Une version plus ancienne n'est installée que si une personne
  [la demande par son numéro](docs/install.fr.md#revenir-à-une-version), après les mêmes vérifications, et jamais une
  version d'avant la limite inscrite dans la version installée. Ses failles connues reviennent avec elle.
- Un commit qui arrive dans le dépôt sans version signée (une pull request fusionnée, un compte compromis sans la clé)
  n'est jamais installé comme mise à jour. Un clone qui a ses propres changements, une archive ZIP et
  [`--dev`](docs/install.fr.md#travailler-sur-le-setup) sont installés tels quels, sans cette vérification.
- Les mods externes sont téléchargés au commit exact noté dans `home/upstream.json`, puis modifiés ; un commit plus
  récent de leur origine n'est jamais pris en silence.

## À quoi fait confiance une installation du setup

- **Un mod est un programme.** Herdr le lance sans l'isoler, avec les droits du compte de la personne : il peut lire et
  modifier ses fichiers, lancer des commandes et utiliser le réseau. Cela vaut pour les mods du setup, les mods externes
  et ceux ajoutés à la main.
- **Les mods emploient les comptes déjà connectés** : `gh`, `az`, `ssh`, Docker, Claude Code. Ce qui est fait dans un mod,
  comme fusionner une pull request ou supprimer une branche, est fait sous ce nom.
- **Des commandes tournent aussi sur les machines liées**, celles ajoutées à Herdr, avec les droits du compte employé
  là-bas : pour lire git, les ports ou les conteneurs, par exemple. Ne lier que des machines de confiance.
- **Les scripts d'installation de Herdr et de Docker ne sont pas vérifiés.** Quand Herdr manque, l'installeur lance le
  script de releases.herdr.dev ; **Installer Docker**, dans la fenêtre Conteneurs, lance celui de get.docker.com sur une
  machine distante. Les deux tournent tels que téléchargés : ce setup ne peut pas les vérifier. Installer d'abord Herdr et
  Docker à la main l'évite.
- **Claude Code reçoit des ajouts**, dans chacun de ses comptes ici : dans `settings.json`, un hook qui lance un script du
  setup après la publication d'un artifact, un autre qui retient les
  [demandes d'autorisation](docs/claude-accounts.fr.md#demandes-dautorisation) (macOS, Linux), et le programme qui ouvre les
  liens ; le plugin session-bar quand ce mod est installé ; une ligne dans `CLAUDE.md` quand Plannotator l'est. La
  [désinstallation](README.fr.md#désinstallation) les retire.

## Ce contre quoi le setup ne protège pas

- Un programme qui tourne déjà sous le même compte : il peut faire tout ce que peut un mod, et modifier les mods. Un agent
  libre de lancer n'importe quel programme en est un : il peut répondre à ses propres demandes d'autorisation, avec `hc keys`
  ou le hook du setup. Le bac à sable de Claude Code empêche les deux, sauf s'il a été
  [réglé pour le laisser passer](docs/claude-accounts.fr.md#demandes-dautorisation).
- Un mod ajouté à la main, ou une modification faite dans le clone ou dans le dossier Herdr : rien ne les vérifie.
- Une faille de Herdr ou d'un mod externe. Le commit noté dit quel code tourne, pas qu'il est sans faille.
