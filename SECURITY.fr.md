# Politique de sécurité

[English](SECURITY.md)

## Version prise en charge

Seule la **dernière version** de chaque [canal](docs/install.fr.md#canaux) reçoit des corrections. Les installations
vérifient seules les mises à jour toutes les 10 minutes : une correction leur arrive sous forme de nouvelle version ;
les anciennes versions ne sont pas corrigées.

## Signaler une vulnérabilité

La signaler en privé, jamais dans une issue, une discussion ou une pull request publique :

1. ouvrir l'onglet **Security** du dépôt, puis **Report a vulnerability**
   ([lien direct](../../security/advisories/new)) : seul le mainteneur voit le signalement ;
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

- Chaque version est un tag, `v…`, signé avec la clé SSH du setup. Il ne contient que les fichiers nécessaires à une
  version.
- La signature couvre le nom de la version : une version signée publiée sous un autre nom, ou dans un autre canal, est
  refusée.
- À l'installation, le signataire autorisé (`setup/allowed_signers`) est gardé dans le dossier Herdr, et les mises à
  jour sont vérifiées avec lui. Une première installation n'a que la clé de son clone pour vérifier.
- Une mise à jour est aussi refusée quand le tag n'est pas signé par cette clé, a changé depuis que ce clone l'a reçu,
  ou est plus ancien que la version installée (pas de retour en arrière ni de rejeu). Une mise à jour refusée laisse
  l'installation telle qu'elle était.
- Un commit qui arrive dans le dépôt sans version signée (une pull request fusionnée, un compte compromis sans la clé)
  n'est jamais installé comme mise à jour. Un clone qui a ses propres changements, une archive ZIP et
  [`--dev`](docs/install.fr.md#travailler-sur-le-setup) sont installés tels quels, sans cette vérification.
- Les mods externes sont téléchargés au commit exact noté dans `home/upstream.json`, puis modifiés ; un commit plus
  récent de leur origine n'est jamais pris en silence.
