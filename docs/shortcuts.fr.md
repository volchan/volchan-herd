# Raccourcis clavier et commandes

[English](shortcuts.md)

Tous les raccourcis que pose le setup, sur chaque système, et les quelques commandes utiles dans un terminal. Les
raccourcis sont dans `~/.config/herdr-app/keys.json`. Herdr montre la liste telle qu'elle est sur la machine dans sa
fenêtre d'aide (**Cmd+/**, ou **Ctrl+?** sur Windows et Linux) et dans sa palette de commandes, chaque commande par son
nom avec sa touche (**Cmd+Maj+P**, **Ctrl+Maj+P**).

Sur Mac, **Alt** est la touche Option. **aucun** signifie que le système n'a pas de raccourci pour cela.

Sur Windows et Linux, un raccourci posé ici n'arrive plus au programme du terminal, **Alt+H**, **J**, **K**, **L** et
**Alt+1…9** compris.

## Espaces

| Effet | macOS | Windows / Linux |
|---|---|---|
| Nouvel espace | **Cmd+N** | **Ctrl+Maj+N** |
| Afficher l'espace 1 à 9 | **Ctrl+1…9** | **Alt+1…9** |
| Espace suivant | **Cmd+Alt+]** | **Ctrl+Maj+Page Down** |
| Espace précédent | **Cmd+Alt+[** | **Ctrl+Maj+Page Up** |
| Renommer l'espace | **Maj+F2** (avec Fn sur un portable) | **Maj+F2** |
| Chercher un espace, un onglet ou un agent | **Cmd+P** | **Ctrl+Maj+K** |

## Agents

| Effet | macOS | Windows / Linux |
|---|---|---|
| Tous les agents, ceux qui attendent en tête, et leur réponse : voir [Agents en attente](agents-window.fr.md) | **Cmd+Alt+A** | **Ctrl+Alt+A** (sur Windows, comme AltGr+A) |
| Agent suivant, dans l'ordre de la liste | **Cmd+]** | **Alt+↓** |
| Agent précédent | **Cmd+[** | **Alt+↑** |
| Agent à voir suivant (les bloqués, puis ce que le rail [met en avant](islands.fr.md#ce-qui-est-mis-en-avant)) ; à nouveau pour celui d'après | **Cmd+Alt+J** | **Ctrl+Alt+J** (sur Windows, comme AltGr+J) |

## Onglets

| Effet | macOS | Windows / Linux |
|---|---|---|
| Nouvel onglet | **Cmd+T** | **Ctrl+Maj+T** |
| Fermer l'onglet et arrêter ses terminaux | **Cmd+W** | **Ctrl+Maj+W** (sur macOS, Cmd+Maj+W ferme un pane) |
| Onglet suivant | **Ctrl+Tab**, **Cmd+Maj+]** | **Ctrl+Tab**, **Ctrl+Page Down**, **Alt+]** |
| Onglet précédent | **Ctrl+Maj+Tab**, **Cmd+Maj+[** | **Ctrl+Maj+Tab**, **Ctrl+Page Up**, **Alt+[** |
| Afficher l'onglet 1 à 9 | **Cmd+1…9** | **Ctrl+1…9** (sur macOS, Ctrl+1…9 affiche un espace) |
| Renommer l'onglet | **F2** (avec Fn sur un portable) | **F2** |

## Panes

| Effet | macOS | Windows / Linux |
|---|---|---|
| Diviser à droite | **Cmd+D** | **Ctrl+Maj+O** |
| Diviser en bas | **Cmd+Maj+D** | **Ctrl+Maj+E** |
| Fermer le pane et arrêter son terminal | **Cmd+Maj+W** | **Ctrl+Maj+X** |
| Zoomer le pane, ou tout réafficher | **Cmd+Maj+Entrée** | **Ctrl+Maj+Z** |
| Aller au pane ou panneau de gauche | **Cmd+Alt+←** | **Alt+H**, **Alt+←** |
| Aller au pane ou panneau de droite | **Cmd+Alt+→** | **Alt+L**, **Alt+→** |
| Aller au pane ou panneau du dessus | **Cmd+Alt+↑** | **Alt+K** |
| Aller au pane ou panneau du dessous | **Cmd+Alt+↓** | **Alt+J** |
| Échanger avec le pane à gauche, à droite, au-dessus, au-dessous | **Cmd+Alt+Maj+←**, **Cmd+Alt+Maj+→**, **Cmd+Alt+Maj+↑**, **Cmd+Alt+Maj+↓** | **Alt+Maj+H**, **Alt+Maj+L**, **Alt+Maj+K**, **Alt+Maj+J** |

## Terminal

Ceux-ci agissent quand un terminal a le clavier.

| Effet | macOS | Windows / Linux |
|---|---|---|
| Copier la sélection ; sans sélection, le programme reçoit la touche | **Cmd+C** | **Ctrl+Maj+C**, **Ctrl+Insert** |
| Coller | **Cmd+V** | **Ctrl+Maj+V**, **Maj+Insert** |
| Coller une image dans le terminal d'une autre machine ; sinon le programme reçoit la touche | **Ctrl+V** | **Ctrl+V** (sur Windows, il colle aussi du texte) |
| Sélectionner tout l'écran et l'historique | **Cmd+A** | aucun |
| Chercher dans l'écran et l'historique | **Cmd+F** | **Ctrl+Maj+F** |

### Envoyés au programme

Ceux-ci ne font que taper une séquence de contrôle : l'effet dépend du programme. Celui donné ici est celui d'un shell
courant.

| Effet | macOS | Windows / Linux |
|---|---|---|
| Reculer d'un mot | **Alt+←** | **Ctrl+←** |
| Avancer d'un mot | **Alt+→** | **Ctrl+→** |
| Effacer le mot précédent | **Alt+Retour arrière** | **Ctrl+Retour arrière** |
| Début de ligne | **Cmd+←** | aucun |
| Fin de ligne | **Cmd+→** | aucun |
| Effacer la ligne (dans bash, jusqu'à son début) | **Cmd+Retour arrière** | aucun |

## Les fenêtres et les mods du setup

| Effet | macOS | Windows / Linux |
|---|---|---|
| Titres automatiques, s'ils sont installés : voir [Titres automatiques](auto-title.fr.md) | **Cmd+Alt+T** | **Ctrl+Maj+A** |
| Revive, s'il est installé : voir [Revive](revive.fr.md) | **Cmd+Maj+R** | **Ctrl+Maj+R** |

Les autres fenêtres s'ouvrent par un bouton ou un menu de la [disposition islands](islands.fr.md), ou par la palette de
commandes, sous **Volchan's Herd**. L'agent à voir suivant, sous [Agents](#agents), vient du rail islands.

## Herdr lui-même

| Effet | macOS | Windows / Linux |
|---|---|---|
| Aide : tous les raccourcis | **Cmd+/**, **Cmd+Maj+/** | **Ctrl+?**, **Ctrl+Maj+/**, **Ctrl+Maj+?** |
| Palette de commandes | **Cmd+Maj+P** | **Ctrl+Maj+P** |
| Réglages de Herdr | **Cmd+,** | **Ctrl+,** |
| Disposition suivante | **Cmd+Maj+L** | **Ctrl+Maj+L** |
| Masquer ou afficher le rail | **Cmd+B** | **Ctrl+Maj+B** |
| Agrandir | **Cmd+=**, **Cmd++** | **Ctrl+=**, **Ctrl++** |
| Réduire | **Cmd+-** | **Ctrl+-** |
| Taille normale | **Cmd+0** | **Ctrl+0** |
| Réduire la fenêtre dans le Dock | **Cmd+M** | aucun |
| Masquer Herdr | **Cmd+H** | aucun |
| Masquer les autres apps | **Cmd+Alt+H** | aucun |
| Quitter Herdr | **Cmd+Q** | aucun |

**Ctrl+Alt+Maj+Échap**, sur tous les systèmes, est la sortie de secours de Herdr quand l'écran est cassé : il met de côté
la disposition et `keys.json` (fichiers `*.reset-…`) et revient à l'écran par défaut de Herdr. Il ne se change pas.

## Dans une fenêtre

Ces touches ne sont pas dans `keys.json`.

<!-- not keys.json -->
| Effet | macOS | Windows / Linux |
|---|---|---|
| Fermer la fenêtre ou le menu, ou revenir d'un cran | **Échap** | **Échap** |
| Se déplacer dans une liste, un menu ou une barre latérale | **↑**, **↓** | **↑**, **↓** |
| Lancer le bouton principal, ou ouvrir la ligne choisie | **Entrée** | **Entrée** |
| Explorateur de dossiers : remonter d'un dossier | **Retour arrière** | **Retour arrière** |
| Agents en attente : autoriser, refuser la demande affichée | **Cmd+Entrée**, **Cmd+Retour arrière** | **Ctrl+Entrée**, **Ctrl+Retour arrière** |
| Agents en attente : aller au terminal | **Ctrl+O** | **Ctrl+O** |
| Timesheet : enregistrer la journée, ou confirmer sa suppression | **Cmd+Entrée** | **Ctrl+Entrée** |
| Timesheet : jour précédent, suivant, hors d'un champ de texte et sans liste déroulante ouverte | **Alt+←**, **Alt+→** | **←**, **→** |
| Barre de recherche d'un terminal : résultat suivant, précédent | **Entrée**, **Maj+Entrée** | **Entrée**, **Maj+Entrée** |

L'[arborescence de fichiers](filetree.fr.md#clavier) et [Revive](revive.fr.md#clavier) ont leurs propres touches. Dans un
terminal dont le programme prend la souris, Maj + clic droit ouvre le menu de Herdr. **Cmd-clic** (Windows et Linux :
**Ctrl-clic**) sur `src/cart.ts:42` dans un terminal ouvre le fichier [à cette ligne](file-viewer.fr.md#à-une-ligne).

## Changer un raccourci

Modifier `~/.config/herdr-app/keys.json` ; le changement s'applique dès l'enregistrement. `global` agit partout,
`terminal` quand un terminal a le clavier, et il l'emporte sur `global`. Les touches s'écrivent `cmd`, `ctrl`, `alt`,
`shift`, reliées par `-`. Par exemple, pour donner un second raccourci à l'agent suivant, ajouter cette ligne en tête de
`global` (sur Windows et Linux, `ctrl-shift-y` à la place) :

```json
"cmd-shift-j": "agent.next",
```

- Pour rendre une touche au programme du terminal, lui donner la valeur `terminal`.
- Si le fichier est invalide, Herdr garde la dernière bonne version et écrit pourquoi dans `keys.error`, au même endroit.
  Lancé avec un fichier invalide, il n'a aucun raccourci tant que le fichier n'est pas corrigé.
- À une mise à jour, un `keys.json` jamais modifié reçoit les nouveaux raccourcis. Un fichier modifié, ne serait-ce que
  d'une espace, reste tel quel : ajouter les nouveaux raccourcis à la main d'après cette page.

## Commandes dans un terminal

Les mêmes dans PowerShell et dans un shell POSIX.

| Commande | Ce qu'elle fait |
|---|---|
| `herdr-app status` | ce que la fenêtre affiche, et les erreurs |
| `herdr-app ls` | les espaces, leurs onglets et leurs terminaux |
| `herdr-app commands` | chaque commande, ses arguments, ce qu'elle fait |
| `herdr-app do layout.switch` | lancer une commande, ici la disposition suivante |
| `herdr-app check <dossier du mod>` | charger un mod une fois et dire ce qui ne va pas |

Pour installer, mettre à jour et retirer le setup, voir [Ligne de commande](../README.fr.md#ligne-de-commande).

## Quand un raccourci ne fait rien

- Le système ou une autre app garde peut-être la touche : changer l'un des deux.
- L'agent à voir suivant ne fait rien quand rien d'autre n'attend d'être vu, ou tant que le rail est masqué.
- Les titres automatiques et Revive demandent leur mod.
- Lancer `herdr-app status` et regarder `keys.error`.
