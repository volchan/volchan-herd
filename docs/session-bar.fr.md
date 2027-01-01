# Barre de session Claude Code

[English](session-bar.md)

La barre de session est la fine barre en bas de la fenêtre. À gauche, elle montre le dossier du terminal actif, sa
branche git et ses compteurs, et les agents qui attendent une action. À droite, quand le terminal actif fait tourner
Claude Code, elle montre le modèle, l'effort, et la part utilisée de la fenêtre de contexte et des quotas de 5 heures
et de 7 jours.

![La barre de session sur un pane Claude Code : dossier, branche, compteurs git, pastilles d'agents, prévision de quota, modèle et jauges](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/session-bar-wide.png)

## Gestes principaux

| Geste | Effet |
|---|---|
| Cliquer sur la branche | la copier |
| Cliquer sur **↑** ou **↓** | menu git |
| Cliquer sur la pastille d'un agent qui attend | la [fenêtre Agents](agents-window.fr.md), sur cet agent |
| Cliquer sur une autre pastille d'agent | aller à son pane |
| Cliquer sur **+n** | la fenêtre Agents, avec tous les agents |
| Cliquer sur le modèle ou une jauge | carte Claude Code |

## Où la trouver

- En bas de la fenêtre, sous les panes et les colonnes latérales (voir
  [Islands](islands.fr.md#plan-de-la-disposition)).
- Mod optionnel, proposé quand Claude Code est installé : l'installer depuis la
  [fenêtre Volchan's Herd](volchan-herd.fr.md) (**Barre de session Claude Code**) s'il a été ignoré.

## Prérequis

- git pour la branche et les compteurs.
- Claude Code pour la partie droite, avec le plugin Claude Code de la barre. Le setup installe sa propre copie du
  plugin, `session-bar@herdr-setup`, à l'installation du mod (elle remplace l'original `session-bar@herdr-mods`, qui
  écrit dans un mauvais dossier sous Windows).
- Les espaces distants fonctionnent aussi (`sh` sur la machine distante).
- macOS, Linux ou Windows (`sh` de Git for Windows).

## Réglages

Aucun dans la barre. Le plugin Claude Code a une option : une ligne sous l'invite de Claude Code avec les mêmes
informations, pour un usage hors de Herdr. Elle est désactivée par défaut.

## Fonctionnalités

### Côté gauche

- **Dossier** : le dossier du pane actif, avec le dossier personnel écrit `~` (chemin complet dans l'infobulle).
- **Branche** (accent) : un clic la copie (« Copié »). Infobulle « Suit origin/main · cliquer pour copier ».
  Affiche « détachée » quand HEAD est détaché.
- **↑ N** (infobulle « N commits à envoyer ») et **↓ N** (« N commits à récupérer ») : un clic sur l'un ou l'autre ouvre le menu git.
- Compteur des **modifications** (crayon, infobulle « Non commités : N (non suivis : M) · ouvrir les modifications »)
  et **conflits** (avertissement rouge, « N fichiers en conflit · ouvrir les modifications ») : un clic amène l'arborescence de l'îlot Fichiers au premier plan.
- Compteur des fichiers **indexés** et compteur des **stashs**, quand la barre est assez large.
- **Pastilles d'agents** : jusqu'à 3 agents qui ne sont pas inactifs (moins sur une barre étroite), les plus urgents
  d'abord (attend une réponse, puis terminé, puis en cours), chacune teintée de la couleur de son état et nommée d'après
  son espace ; les agents en trop se replient en « +n ». Un clic sur un agent qui attend ouvre la
  [fenêtre Agents](agents-window.fr.md) sur lui, pour lire ce qu'il demande ; un clic sur « +n » l'ouvre sur sa liste ;
  un clic sur un autre donne le focus à son pane. L'infobulle donne le nom entier, la machine et le pane ou l'onglet.
  Quand « +n » cache des agents qui attendent, il passe en rouge avec leur icône, son infobulle les compte, et un clic
  ouvre la fenêtre sur le premier d'entre eux. La barre elle-même ne répond jamais à un agent. Sans la fenêtre Agents
  (mod `agents-window` retiré, constaté en moins de 30 s), chaque pastille donne le focus à son pane, et le survol des
  pastilles affiche une carte qui liste tous les agents.

### Menu git

![Le menu git ouvert depuis les compteurs de push et de pull](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/session-bar-git.png)

Depuis **↑** ou **↓** : **Push de N commits** (vers la branche amont), **Pull de N commits** (fast-forward uniquement),
**Fetch** (« mettre à jour ↑ ↓ depuis le dépôt distant »). Une notification suit : « Push en cours… », puis « Push terminé »
avec la dernière ligne de git, ou « Échec du push » avec son erreur (de même pour pull et fetch).

### Côté droit (Claude Code)

Affiché seulement quand le pane actif fait tourner Claude Code.

- **Pastille du modèle** (accent) : par exemple « Opus 5.5 · high » (l'effort s'affiche quand la barre est assez large) ;
  l'infobulle donne l'identifiant complet du modèle et la taille de la fenêtre de contexte.
- **Jauges** : **ctx** (fenêtre de contexte), **5h** et le quota de 7 jours (**7j**), chacune avec une petite barre et
  un pourcentage. Une jauge passe en ambre à 80 % et en rouge à 95 %. Sur une barre étroite, seule ctx est affichée.
- **Prévision de quota**, à gauche du compte : « 7j plein vers sam. 16:00 » quand, au rythme tenu depuis le début du
  quota, il se remplit avant sa remise à zéro, puis « 7j plein jusqu'à dim. 09:00 » une fois épuisé. Un seul quota à la
  fois : d'abord un quota plein, sinon le premier à se remplir. Rien ne s'affiche dans les premiers 5 % de la durée du
  quota, ni quand il se remplirait de justesse.
  - L'heure est arrondie, à 10 minutes pour 5h et à l'heure pour 7j : c'est le rythme tenu jusque-là, pas une promesse.
  - Après la remise à zéro d'un quota, sa jauge affiche « – » jusqu'à ce que la réponse suivante apporte le nouveau chiffre.
  - Des chiffres de plus de 10 minutes sont atténués, car une autre session a pu utiliser le compte entre-temps. Pas
    un quota plein : il le reste jusqu'à sa remise à zéro.
- **Pastille Routeur** : seulement si le plugin Claude Code tiers cc-model-router est installé : « Routeur actif »,
  « coupé » ou « désactivé », avec une infobulle qui explique l'état.
- **Pastille de compte** : avec plusieurs comptes Claude Code sur la machine (voir
  [Plusieurs comptes Claude Code](claude-accounts.fr.md)), le compte de la session, nommé
  d'après son organisation, avec l'infobulle « Compte Claude : {nom} ({dossier}) ». Le plugin écrit le dossier de
  config de la session ; avec un seul compte, la pastille reste cachée. Avec des
  [règles par dossier](claude-accounts.fr.md#compte-par-dossier), une session qui tourne sur un autre compte que celui que
  donne maintenant son dossier (elle a démarré avant la règle) affiche la pastille en ambre, même avec un seul compte,
  avec l'infobulle « Démarré sur {compte} avant la règle. Les nouveaux agents de ce dossier démarrent sur {règle} ».
  Un fichier
  `~/.local/state/herdr-session-bar/<terminal id>.account` qui contient un nom (écrit par exemple par une ligne d'état
  Claude Code personnalisée) passe avant l'organisation, et c'est la seule source pour un terminal sur une machine
  distante.
- Un clic sur le modèle, une jauge ou la pastille Routeur ouvre une carte : **CLAUDE CODE**, le modèle, l'effort et la
  taille du contexte, une ligne par jauge, avec l'heure de remise à zéro
  de chaque quota, et « mis à jour il y a N min ».

![La carte Claude Code : modèle, effort, taille du contexte, et jauges avec leur remise à zéro](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/session-bar-claude.png)

Les valeurs viennent du plugin Claude Code, qui les écrit au début d'une session et après chaque tour. Le setup
installe le plugin dans chaque compte Claude Code ; l'effort de dernier recours est celui du `settings.json` de ce
compte. Après une mise à jour du setup, une session déjà ouverte garde l'ancien plugin, sans les heures de remise à zéro ni
la prévision : la relancer.

### Tailles

- 900 pixels et plus : toutes les jauges, la prévision de quota, 3 pastilles d'agents.
- De 620 à 900 : effort, compteurs staged et stash, 2 pastilles d'agents.
- Plus étroit : la jauge ctx seule, 1 pastille d'agent.

Ce qui n'entre pas en entier n'est pas affiché : un agent se replie dans « +n », ceux qui attendent une réponse en
dernier ; un compteur git est masqué. Avec la fenêtre Agents, ceux des fichiers indexés et des stashs le sont d'abord :
ils laissent la place à un agent qui attend. La prévision de quota peut replier les agents qui travaillent ou ont
terminé, jamais un agent qui attend : sans place pour les deux, elle est seulement dans l'infobulle de la jauge et la
carte Claude Code.

## Quand une limite arrête un agent

La barre dit seulement quand le quota revient. C'est Claude Code qui
[attend la remise à zéro et continue la tâche](https://code.claude.com/docs/en/interactive-mode#wait-for-a-usage-limit-to-reset),
à partir de la version 2.1.234, dans une session connectée avec un abonnement claude.ai. Laisser la session ouverte et
l'ordinateur allumé : fermer Claude Code fait perdre l'attente, et après une veille de plus de 30 minutes environ pendant
la remise à zéro, il demande d'appuyer sur Entrée. Claude Code demande toujours ses autorisations.
Après trois reprises sans nouveau prompt, il s'arrête : `/rate-limit-options` relance l'attente.

- **Pour un agent** : Échap, avec un prompt vide, annule l'attente. `/rate-limit-options` l'annule aussi, ou en lance une :
  « Wait here, then continue automatically ».
- **Pour tous les agents d'un compte** : `/config`, « Continue automatically at usage limit » (`autoContinueAtUsageLimit`
  dans `settings.json`), actif par défaut. Désactivé, Claude Code ouvre le menu à la limite, et chaque agent n'attend que
  si on le lui demande.
- **Une remise à zéro à plus de 24 heures**, souvent celle du quota de 7 jours : Claude Code n'attend pas de lui-même.
  Choisir l'attente dans le menu.

## Origine et modifications du setup

La barre vient de [github.com/cybertron288/herdr-mods](https://github.com/cybertron288/herdr-mods)
(`session-bar`). L'installeur la télécharge à un commit enregistré et applique les modifications du setup :

- **pastilles d'agents** : les agents qui travaillent, attendent une réponse ou ont terminé, et l'accès
  à la fenêtre Agents ;
- **machines distantes** : l'état git et les informations Claude Code des terminaux d'autres machines sont affichés
  (auparavant, rien) ;
- une interrogation périodique plus légère, et aucune quand la fenêtre est masquée ;
- l'aspect du setup : texte à chasse fixe, compteurs en pastilles, dossier complet `~/…`, modèle et effort dans une
  seule pastille ;
- une pastille de compte, et la prévision et la remise à zéro de chaque quota (voir
  [Côté droit](#côté-droit-claude-code)).

Tous les libellés de la barre (infobulles, menu git, notifications, pastille du routeur, carte Claude Code) suivent la
langue du setup.

## Dépannage

- **La partie droite reste vide** avec Claude Code actif : le plugin est absent ou n'a encore rien écrit. Vérifier que
  `session-bar@herdr-setup` est installé et activé dans Claude Code (`/plugin`), puis envoyer un message dans Claude
  Code. Relancer l'installeur réinstalle le plugin. Si le plugin d'origine a été installé à la main :
  `claude plugin uninstall session-bar@herdr-mods`.
- **Windows, la barre reste vide** : le plugin d'origine écrit dans le mauvais dossier ; la copie du setup corrige cela.
  Voir le [README](../README.fr.md#dépannage).
- **Seul le dossier est affiché** : le dossier n'est pas un dépôt git.
- **« Échec du push »** : lire le message de git dans la notification (pas de branche amont, push rejeté, pas d'accès).
