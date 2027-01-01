# Agents en attente

[English](agents-window.md)

Une fenêtre liste les agents de toutes les machines, ceux qui attendent une réponse en tête. Ce que demande Claude Code s'y
lit en entier, puis s'autorise, se refuse, ou se refuse avec un message. Rien n'est tapé dans un terminal, qui garde sa
question et peut toujours y répondre.

![La fenêtre : les agents à gauche, une commande à autoriser ou refuser à droite](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/agents-window.png)

## Gestes principaux

Dans la fenêtre, sur Windows et Linux, **Ctrl** à la place de **Cmd**.

| Geste | Résultat |
|---|---|
| **Cmd+Alt+A** (Windows et Linux : **Ctrl+Alt+A**) | ouvrir la fenêtre ; à nouveau, la fermer |
| **↑**, **↓**, ou un clic sur une ligne | montrer un autre agent |
| **Cmd+Entrée** | autoriser la demande affichée, une fois |
| **Cmd+Retour arrière** | la refuser |
| **Tab**, un message, puis **Entrée** | la refuser avec ce message, que l'agent lit |
| **Page Down**, **Page Up** | faire défiler une longue demande |
| **Ctrl+O**, sur Mac aussi | aller au terminal de l'agent |
| **Entrée** | lancer le bouton affiché, quand il ouvre le terminal ou une relecture. N'autorise jamais |
| **Échap** | vider le message, quitter son champ, puis fermer |

**Entrée**, **Ctrl+O** et **Échap** ouvrent un terminal ou ferment la fenêtre quand la touche est relâchée : maintenue, elle
continuerait dans ce terminal, où elle peut répondre à une question.

## Où la trouver

- Le raccourci ci-dessus. Un `keys.json` modifié ne le reçoit pas à la mise à jour : la fenêtre de
  [Volchan's Herd](volchan-herd.fr.md), sous **Commandes**, donne la ligne à coller.
- La notification d'un agent qui attend, et sa pastille dans la [barre de session](session-bar.fr.md), l'ouvrent sur cet
  agent.
- La palette de commandes, sous **Volchan's Herd › Agents**.

## Prérequis

Elle fait partie de la base. Pour répondre depuis la fenêtre, l'agent doit être Claude Code, dans un terminal de Herdr sur
macOS ou Linux, avec Node.js et le setup sur sa machine. Voir [ce que fait son hook](claude-accounts.fr.md#demandes-dautorisation).
Les autres agents sont listés, et on leur répond dans leur terminal.

## Réglages

Aucun.

## La liste

Quatre groupes : **En attente**, **Terminés** (finis depuis le dernier regard), **Au travail** et **Au repos**, replié au
départ. Un clic sur un groupe le replie. Chaque ligne donne l'espace, la machine quand c'en est une autre, depuis quand
l'agent est dans cet état, et ce qu'il demande ou le nom de son onglet. Rien ne bouge sous la sélection : un agent qui se
met à attendre arrive en dernier dans son groupe. Quand d'autres attendent plus bas, une pastille rouge au bord du bas les
compte.

Un agent dont une [relecture Plannotator](reviews.fr.md) attend est aussi dans le premier groupe : **Entrée** ouvre la liste
des relectures.

## La demande

- **Tout est affiché** : la commande, puis chaque autre champ que l'outil reçoit, comme « Hors du bac à sable de Claude
  Code », et le dossier de l'agent au-dessus. Ce que l'agent dit de sa commande est présenté comme ses propres mots.
- **Les caractères cachés s'affichent en code** : `⟨U+202E⟩` retourne le texte, `⟨U+200B⟩` n'a pas de largeur. Les
  lettres qui s'écrivent de droite à gauche (arabe, hébreu) aussi : elles déplaceraient le texte autour d'elles. Les lettres
  qui se ressemblent ne sont pas signalées.
- **Autoriser reste éteint tant que la fin n'a pas été à l'écran.** Une ligne orange dit combien il en reste.
- **La fenêtre suit la largeur de Herdr**, et le texte passe à la ligne. Quand Herdr est trop petit pour montrer toute la
  demande, Autoriser reste éteint et la fenêtre le dit.

![Une longue commande : Autoriser est éteint, et une ligne dit combien de lignes il reste](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/agents-window-long.png)

- **Autoriser vaut une fois.** « Ne plus demander » reste au terminal : il écrit une règle durable.
- Les boutons ne font rien pendant la première demi-seconde d'une demande : un clic ou une touche destinés à la précédente
  sont perdus, pas appliqués. Après une réponse, l'agent en attente suivant s'affiche.

## Quand on ne peut pas répondre ici

| La fenêtre dit | Pourquoi |
|---|---|
| Répondre dans le terminal | Un autre agent que Claude Code, une question à choix, un plan, un sous-agent, Windows, une autre machine sans le setup, un compte sans les [réglages du setup](claude-accounts.fr.md#demandes-dautorisation), ou une demande de plus de 64 Ko. La fenêtre dit laquelle quand elle le sait : un autre agent, Windows, pas de setup sur cette machine. En dessous, elle montre la question telle que l'agent l'a dite à Herdr, s'il l'a fait : ce texte est peut-être coupé, donc ni Autoriser ni Refuser |
| Cette machine : Node.js introuvable | Node.js lit les demandes. Herdr le cherche dans son PATH, puis là où Homebrew, nvm, fnm, Volta, mise, asdf, nodenv, n et Nix le mettent. L'installer, ou en mettre un lien dans `~/.local/bin` : `ln -s "$(command -v node)" ~/.local/bin/` |
| Cette machine : les demandes ne se lisent pas | Le programme qui les lit a échoué : **Copier l'erreur** en donne la cause. La fenêtre réessaie toutes les 3 secondes |
| Plusieurs demandes à la fois | Le terminal n'en montre qu'une, et rien ne dit laquelle |
| La demande est trop longue pour être lue ici | Plus de 2 000 lignes |
| Trop tard : la question était déjà close | Elle a reçu sa réponse dans le terminal, ou Claude Code s'est arrêté. La réponse n'a pas été appliquée, et ne peut pas tomber sur la question suivante |
| build-box ne répond pas, depuis 2 min | La machine est absente. Sa demande reste à l'écran, sans ses boutons, jusqu'à son retour |
| La réponse n'est peut-être pas arrivée | La machine ne l'a pas confirmée. Tant que la demande s'affiche, elle attend toujours : répondre à nouveau, ou aller au terminal |

**Ouvrir le terminal** mène à la question, sauf si elle est déjà close : elle n'y est plus.

## Fonctionnement

Ouverte, la fenêtre lit les demandes toutes les 3 secondes, et seulement sur les machines où un agent attend. Fermée, elle ne
lit rien. Une réponse va à la demande affichée, par son numéro : elle ne peut pas en atteindre une autre. Ni les demandes ni
les réponses ne sont écrites dans un fichier, un journal, ou le texte de **Copier l'erreur**.

Ce que cela arrête, et ce que cela n'arrête pas quand un agent peut lancer n'importe quel programme, est dans
[Demandes d'autorisation](claude-accounts.fr.md#demandes-dautorisation).
