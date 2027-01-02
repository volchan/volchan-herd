# Plusieurs comptes Claude Code

[English](claude-accounts.md)

Claude Code range un compte dans un dossier de config : `~/.claude` par défaut, un autre quand il est lancé avec
`CLAUDE_CONFIG_DIR` (par exemple un compte de travail dans `~/.claude-work`). Le setup trouve les comptes de la machine
de la même façon partout :

- `~/.claude`, le compte par défaut ;
- chaque dossier `~/.claude-*` qui contient un `.claude.json` ;
- chaque dossier qu'un profil shell donne à `CLAUDE_CONFIG_DIR` : `.zshrc`, `.zprofile`, `.zshenv`, `.bashrc`,
  `.bash_profile`, `.profile`, le `config.fish` de fish et le profil PowerShell, y compris un hook qui choisit le compte
  selon le dossier ;
- chaque dossier cité dans le `programs.json` de Herdr (un agent lancé par `env CLAUDE_CONFIG_DIR=… claude`) ;
- chaque dossier utilisé par les règles par dossier ci-dessous.

Ce que le setup en fait :

- L'installeur ajoute ses réglages Claude Code (pages ouvertes sur la machine qui affiche, un port libre pour chaque
  relecture Plannotator, [hook des demandes d'autorisation](#demandes-dautorisation), plugin de la barre de session) à
  chaque compte, et la désinstallation les retire de chaque compte. Quand Plannotator est installé, il ajoute aussi une
  ligne au `CLAUDE.md` du compte, pour que les agents lisent l'adresse d'une relecture au lieu de supposer un port :
  « Never pick or assume a Plannotator port: read the review's URL (`url`) in `~/.plannotator/sessions/<pid>.json`. » Une
  ligne qui cite déjà `~/.plannotator/sessions` ou `PLANNOTATOR_PORT`, modifiée ou non, est laissée telle quelle et rien
  n'est ajouté. Dans la fenêtre Volchan's Herd,
  [Règles par dossier](volchan-herd.fr.md#comptes-claude-code) donne à chaque compte un interrupteur **Réglages du setup**,
  activé par défaut : désactivé, il retire les réglages du setup de ce compte. Un compte trouvé plus tard reçoit les
  réglages à l'installation ou à la mise à jour suivante.
- Un `settings.json` que l'installeur ne peut pas lire ou écrire (lecture seule), ou qui ne contient pas des réglages de Claude
  Code, est laissé tel quel : une ligne le nomme, et l'installation continue.
- La [barre de session](session-bar.fr.md) nomme le compte d'une session Claude Code (son organisation) quand il
  y en a plusieurs.
- La [feuille de temps](timesheet.fr.md) les liste dans ses réglages Agent, chacun avec son accès à Atiméüs, et
  appelle Atiméüs avec celui choisi.
- Claude Code tourne sous le compte par défaut avec `CLAUDE_CONFIG_DIR` effacé (sur macOS, le régler sur `~/.claude`
  est une autre connexion), sous les autres avec la variable réglée. Une session prend ce que son environnement
  contient au lancement de `claude` : l'export d'un profil shell, un outil comme direnv ou mise, ou les règles par
  dossier ci-dessous.

## Demandes d'autorisation

Sur macOS et Linux, quand Node.js est installé, le setup ajoute un hook (`PermissionRequest`) au `settings.json` de chaque
compte. Dans un terminal de Herdr, quand Claude Code demande s'il peut lancer une commande ou modifier un fichier, le hook
(`bin/herdr-ask`) retient la demande, pour qu'[une fenêtre de Herdr](agents-window.fr.md) puisse la montrer et y
répondre. Le terminal garde sa question, et y répondre marche comme avant.

- **Où elle attend** : dans la mémoire du hook, 6 heures au plus. Ni la demande ni la réponse n'est écrite dans un fichier ou
  un journal. La réponse passe par une connexion dans `~/.local/state/volchan-herd/ask`, un dossier fermé aux autres
  comptes. Un message joint à un refus apparaît un instant dans la liste des processus de la machine, que d'autres comptes
  peuvent lire.
- **Seulement au terminal** : les demandes d'un sous-agent (le terminal ne poserait pas la question tant que le hook en
  retient une), les questions à choix, les plans, une demande de plus de 64 Ko, et toutes les demandes sous Windows. À
  la moindre erreur aussi, la question reste là : une erreur n'autorise jamais rien.
- **Ce qu'il arrête** : un agent qui ne peut qu'écrire des fichiers, ou qui tourne dans le bac à sable de Claude Code, ne
  peut pas répondre à sa propre demande, sauf si le bac à sable a été réglé pour laisser passer ces connexions
  (`allowAllUnixSockets`, ou `allowUnixSockets` avec ce dossier), ou si l'agent peut écrire dans le dossier Herdr, où se
  trouve le script du hook, dans un dossier du `PATH`, ou dans un de ceux où la fenêtre
  [cherche Node.js](agents-window.fr.md#quand-on-ne-peut-pas-répondre-ici).
- **Ce qu'il n'arrête pas** : un agent libre de lancer n'importe quel programme hors du bac à sable peut répondre à sa
  place. Il le peut déjà sans ce hook, en tapant dans son terminal avec `hc keys`. Pour l'éviter, activer le bac à sable de
  Claude Code, et n'autoriser aucune commande hors de lui sans question.
- **Une session déjà ouverte** prend le hook sans être relancée.
- **Le retirer** : l'interrupteur **Réglages du setup** du compte (voir plus haut), ou la désinstallation. Un hook
  personnel sur le même événement reste en place.

## Compte par dossier

La section [Règles par dossier](volchan-herd.fr.md#règles-par-dossier) de Volchan's Herd donne un compte à des dossiers : un
agent lancé sous `~/work/acme` tourne sur `~/.claude-acme`, les autres dossiers sur le compte par défaut. Le dossier le
plus profond l'emporte. Les règles sont gardées par machine, machines distantes comprises (écrites depuis le Mac ou le
PC qui fait tourner Herdr, par son lien SSH), dans `~/.local/state/herdr/claude-accounts.json`.

- Elles s'appliquent partout où `claude` démarre : nouvel agent et Revive de Herdr, un terminal, le terminal d'un
  éditeur. La section écrit `claude-accounts.sh` (et `claude-accounts.ps1` sous Windows) à côté des règles, et une ligne
  en tête de `.zshenv`, `.bashrc` (quand bash sert), du premier de `.bash_profile` / `.bash_login` / `.profile` et des
  profils PowerShell le charge. La ligne finit par `# herdr claude accounts` ; la désinstallation la retire.
- Sous Windows, la ligne va dans le profil de Windows PowerShell et dans celui de PowerShell 7, chacun s'il est installé et
  si sa stratégie d'exécution accepte les scripts locaux. Windows PowerShell les bloque par défaut : son profil est alors
  laissé tel quel, et la section le dit. `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, lancé dans ce PowerShell,
  les autorise ; enregistrer ensuite de nouveau une règle. Le setup ne change jamais la stratégie.
- Un `CLAUDE_CONFIG_DIR` réglé de l'extérieur (un export personnel, direnv, une commande lancée par
  `CLAUDE_CONFIG_DIR=… claude`) passe avant les règles.
- Une session Claude Code en cours garde son compte : les shells qu'elle lance (statusline, hooks, son outil Bash)
  ne suivent pas le dossier où ils tournent.
- Une autre façon qui choisit déjà le compte selon le dossier (direnv, mise, un hook dans un profil shell, un outil
  comme claudenv, le mod Claude Accounts) est listée sous **Déjà en place** dans
  [Règles par dossier](volchan-herd.fr.md#comptes-claude-code) et gardée : ses dossiers peuvent être copiés dans les
  règles, ses fichiers ne sont pas touchés. Les sélecteurs de compte (qui changent qui est connecté à un même dossier
  de config) sont signalés en ambre : utilisés avec des règles, un dossier peut s'ouvrir sur le mauvais compte.
- Un compte donné à un dossier reçoit les réglages du setup (`--claude-on`). fish n'est pas couvert.
