# Journal des modifications

## 1.1.0-rc.4
- Mises à jour : pendant une mise à jour ou un retour à une ancienne version, la fenêtre reste ouverte. Échap, la croix et un clic à côté ne font rien avant la fin. La mise à jour qui apporte ce changement se comporte encore comme avant
- Mises à jour : si Herdr ou le mod se recharge en route, ou si la fenêtre est rouverte, elle montre la mise à jour en cours, puis son résultat
- Fenêtres : une fenêtre dont le mod se recharge reste sous celle qui est ouverte par-dessus, et lui laisse le clavier

## 1.1.0-rc.3
- Agents : quand la question reste dans le terminal, comme celle d'un sous-agent de Claude Code, la fenêtre montre ce que Herdr en sait, peut-être coupé, avec le bouton pour aller répondre dans le terminal
- Agents : la notification d'un agent qui attend ouvre la fenêtre des agents même s'il a repris le travail avant le clic
- Fenêtres : quand une fenêtre ouverte au-dessus d'une autre se ferme, celle du dessous reprend le clavier, dans le champ où tu écrivais. Celle qui en remplace une autre l'a tout de suite. Pas encore pour Revive, Git graph et les fenêtres de l'arbre des fichiers
- Mises à jour : une mise à jour coupée avant la fin des comptes Claude Code n'est plus annoncée comme complète, la suivante la termine. Un compte illisible est nommé et n'empêche plus les autres

## 1.1.0-rc.2
- Agents : la notification d'un agent qui attend ouvre la fenêtre des agents, sur cet agent. Celle d'un agent qui a fini mène toujours à son terminal
- Agents : quand la fenêtre ne peut pas montrer une demande, elle dit pourquoi et quoi faire : machine sans le setup, compte sans ses réglages, question qui reste dans le terminal, Node.js introuvable
- Agents : ouvrir de nouveau la fenêtre remplace celle déjà ouverte, sauf si du texte y est tapé, si une réponse part ou si elle a échoué
- Liens et fenêtre des agents : Node.js est trouvé aussi quand seul un gestionnaire de versions l'a installé (nvm, fnm, mise, asdf, Volta…)
- Rail : chaque machine dépliée finit sa liste par une tuile « + » pour y ajouter un espace, au lieu du petit « + » à droite de son nom. Repliée, elle n'en a pas : déplie-la d'abord

## 1.1.0-rc.1
- Agents : une fenêtre liste les agents de toutes les machines, ceux qui attendent d'abord (Cmd+Alt+A, Ctrl+Alt+A sous Windows et Linux). Une demande d'autorisation de Claude Code s'y lit en entier, puis s'autorise ou se refuse, avec un message si besoin. La question reste aussi dans le terminal
- Agents, à savoir : pour cela, sur Mac et Linux, la mise à jour ajoute un hook à chaque compte Claude Code actif. L'interrupteur « Réglages du setup » du compte le retire : à faire avant un retour à la 1.0.0, qui ne sait pas l'enlever (il y reste sans effet). Sous Windows, et pour les autres agents, la fenêtre ouvre leur terminal
- Sécurité : un agent libre de lancer n'importe quel programme peut répondre à ses propres demandes, avec ou sans ce hook. Le bac à sable de Claude Code l'en empêche dans la plupart des cas : SECURITY.fr.md dit lesquels
- Barre du bas : elle dit quand un quota Claude sera plein au rythme actuel, puis quand il revient. Un agent qui attend y garde sa place quand la barre est étroite, et un clic dessus ouvre la fenêtre des agents
- Raccourci : un keys.json modifié reste tel quel, Volchan's Herd > Commandes donne la ligne à copier pour Cmd+Alt+A
- Corrections : plusieurs clics sur un bouton n'ouvrent plus qu'une fenêtre, et ouvrir une autre fenêtre ne ferme pas celle où du texte est saisi

## 1.0.0
- Fichiers : dans l'arbre d'une autre machine, dépose des fichiers sur un dossier ou choisis-les avec C, télécharge avec D. Une carte montre l'avancement. Cmd-clic (Ctrl-clic sous Windows et Linux) sur chemin:ligne dans un terminal ouvre le fichier à cette ligne
- Rail : deux lettres par espace au lieu d'une. Une machine repliée garde en vue l'espace affiché et les agents bloqués, et ceux qui sont hors de vue sont comptés. Volchan's Herd > Général permet d'y mettre aussi en avant les agents terminés et les relectures
- Raccourci : Cmd+Alt+J (Ctrl+Alt+J sous Windows et Linux) montre l'agent bloqué suivant, rail affiché. Un keys.json modifié reste tel quel : Volchan's Herd > Commandes donne la ligne à copier
- Projet : le sprint d'abord, puis ce qui attend une recette, ce qui est bloqué et par quel ticket, et ce qui a rejoint le sprint en retard. Un onglet Privé suit un backlog local (.claude/backlog.md), jamais envoyé à GitHub
- Clavier : les commandes du setup sont dans la palette, dont « Clavier dans le bloc Projet » pour y aller aux flèches. Dans les fenêtres, Tab passe d'un champ à l'autre et Échap ferme d'abord ce qui est ouvert dedans. Après un clic droit, Entrée seule ne copie plus
- Panneaux : un espace déjà vu s'affiche tout de suite, un panneau lent le dit et propose de réessayer. Une erreur se copie d'un bouton, les noms reconnus masqués : à relire avant de coller
- Pull requests : celles qui sont assignées ou à relire viennent en premier. Dans tes dépôts et ceux que tu administres, toutes s'affichent d'office
- Revive : la fenêtre a deux colonnes. Un clic choisit une session, un double-clic va à son terminal. Une session de cette machine se reprend même quand un espace distant est affiché
- Mises à jour : le canal et la version se choisissent dans la fenêtre. Une fois la 1.0.0 installée, une mise à jour qui échoue remet la version installée. Si celle vers la 1.0.0 échoue, la relancer la termine. Aucun retour aux versions datées (2026.…)
- Fond d'écran : l'image du setup est remplacée sans message par une nouvelle (Centaurus A). Une image ou une couleur choisie reste, et se change dans Volchan's Herd > Apparence
- Corrections : un bloc retiré ne revient plus après une mise à jour, le port d'un conteneur distant n'ouvre plus la mauvaise page, et la désinstallation montre chaque étape et ce qui reste. Sur Mac, une notification signale des terminaux sans accès au trousseau, avec la commande qui répare
- Sécurité : réglages et sauvegardes du setup réservés à ton compte (Mac et Linux), pages ouvertes par une autre machine limitées à trois par minute, puis demandées, fichiers distants ouverts avec plus de précautions, machines aux noms proches séparées, changement de clé de signature suivi sans rien faire

## 1.0.0-rc.1
- Fichiers : sur une machine distante, dépose des fichiers sur un dossier ou choisis-les avec C, télécharge un fichier ou un dossier avec D. Une carte montre l'avancement et une copie finie peut être retirée
- Projet : le sprint d'abord, puis ce qui attend une recette, ce qui est bloqué et par quel ticket, et ce qui a rejoint le sprint en retard
- Projet : la commande « Clavier dans le bloc Projet » permet de tout faire aux flèches, avec Entrée et Échap. L'onglet Privé dit depuis combien de jours une tâche attend
- Panneaux : un espace déjà vu montre tout de suite ce qui y avait été lu. Un panneau lent le dit et propose de réessayer
- Feuille de temps et Volchan's Herd : un clic à côté d'une liste ouverte la ferme, sans rien déclencher d'autre
- Fenêtres : Tab passe d'un champ à l'autre sans perdre le clavier, et Échap ferme toujours
- Fichiers : sous Windows, « Afficher dans le dossier » montre le bon élément, même avec une virgule dans le nom
- Clic droit : les menus ne coupent plus leur texte, et « Envoyer les clics droits au programme » dit comment retrouver le menu (Maj + clic droit)
- Copies entre machines : tout fichier qui n'a pas pu être pris est compté et nommé, au lieu d'être oublié sans un mot
- Stats de la machine : la carte montre de nouveau toutes les mesures, et ses chiffres ne se figent plus
- Mises à jour : une mise à jour coupée au mauvais moment ne bloque plus les suivantes. La prochaine répare tout, ou nomme le fichier qui gêne
- Sécurité : sous Windows, un fichier d'une autre machine ouvert depuis l'arbre reste dans son dossier temporaire, quel que soit son nom, et Windows avertit avant de lancer un programme. Deux fichiers distants du même nom ne se remplacent plus, sur tous les systèmes

## 1.0.0-beta.4
- Installation : la première installation vérifie elle aussi la signature de la version avant de s'en servir. Une clé de secours existe, et les mises à jour suivent seules un changement de clé
- Fichiers : Cmd-clic (Ctrl-clic sous Windows et Linux) sur fichier:ligne dans un terminal ouvre le fichier à cette ligne, sur cette machine ou une autre
- Rail : élargi, il garde les mêmes tuiles, dossiers et marques que replié, avec le texte à côté
- Rail : Général > « Barre des espaces : mettre en avant » ajoute les agents terminés et les relectures Plannotator aux agents bloqués, rassemblés ou une tuile chacun. Un clic ouvre l'agent
- Volchan's Herd : une section Commandes liste les commandes du setup et leurs touches, avec une recherche. Un raccourci manquant montre la ligne à copier
- Projet : l'onglet Privé marche aussi dans un dossier sans git, avec .claude/backlog.md ou backlog.md
- Projet et Pull requests : une machine occupée est redemandée au lieu d'afficher une erreur
- Échap ferme d'abord la liste, le champ ou la confirmation ouverte, puis la fenêtre. Plus moyen de couper un nettoyage de branches en fermant la fenêtre
- Clic droit dans un terminal, un onglet ou un espace : plus rien n'est en surbrillance avant ton choix. Entrée ne copie donc plus toute seule
- Boutons désactivés : le même aspect partout, et ils disent pourquoi
- Feuille de temps : sous Windows et Linux, les flèches changent de jour dans l'éditeur d'un jour
- Réglages : fermer une fenêtre pendant un enregistrement ne bloque plus les suivants (Feuille de temps, Pull requests, Projet), et un setup.json illisible un instant ne les remet plus à zéro
- Mises à jour : un échec n'annonce plus à tort que rien n'a changé quand setup.json est tenu par un autre programme
- Désinstallation : depuis Volchan's Herd, un onglet terminal montre les étapes et le résultat, nomme ce qui reste et permet de la terminer
- Auto Title : le bouton Installer marche de nouveau, il échouait depuis la beta 1. Les deux icônes manquantes de Revive sont revenues
- Linux : l'installation ajoute ce qui manque sur Debian, Fedora, Arch et openSUSE
- Comptes Claude : un compte dont le dossier contient un espace n'est plus oublié
- Windows : l'installation accepte les crochets et les apostrophes courbes dans les noms, et s'arrête si le téléchargement de Herdr est coupé
- Mises à jour : un téléchargement fait par un autre compte, en administrateur par exemple, est refait au lieu de bloquer
- Mises à jour : un téléchargement gardé en cache et abîmé ou illisible est refait tout seul
- Projet : en panneau étroit, les icônes de l'en-tête ne sont plus coupées
- Rail : élargi, la ligne sous la souris se marque tout de suite, une seule à la fois
- Panneaux : un panneau déplacé revient toujours, même si l'enregistrement échoue ou si Herdr se ferme pendant le geste
- Fichiers : une copie de dossier dont un fichier manque le dit, au lieu de s'annoncer complète
- Sécurité : une clé privée est masquée en entier dans une erreur copiée, et deux machines aux noms proches ne partagent plus la même connexion

## 1.0.0-beta.3
- Rail : une machine repliée devient un dossier, avec son nombre d'espaces et leur état le plus urgent. L'espace affiché et les agents bloqués restent sortis dessous
- Rail : les agents bloqués hors de vue sont comptés dans une pastille, un clic y mène. Une machine injoignable est marquée et estompée
- Raccourci : Cmd+Alt+J (Ctrl+Alt+J sous Windows et Linux) montre l'agent bloqué suivant, rail affiché. Un keys.json jamais modifié le reçoit avec la mise à jour. Un keys.json modifié reste tel quel, et l'installeur nomme les raccourcis à ajouter
- Palette : toutes les commandes et fenêtres du setup y sont, dans le groupe Volchan's Herd. Une page de la doc liste tous les raccourcis, pour chaque système
- Versions : Mises à jour > Toutes les versions installe la version choisie. Un retour demande confirmation et sauvegarde d'abord. Aucune version avant la 1.0.0-beta.3 ne peut être choisie
- Mises à jour : une mise à jour qui échoue ou est coupée remet la version installée. Lancée depuis la beta.2 ou avant, pas encore : la relancer la termine
- Sécurité : sur Mac et Linux, les réglages, sauvegardes et fichiers temporaires du setup ne sont lisibles que par le compte qui l'utilise. Les pages ouvertes par une autre machine sont limitées à trois par minute, puis demandent
- Pages : une page demandée par un programme s'ouvre une seule fois, là où Herdr est utilisé, avec cette version sur les deux machines
- Erreurs : celles des panneaux se copient aussi, les noms reconnus masqués. À relire avant de coller
- Projet : un onglet Privé pour un backlog local (.claude/backlog.md), jamais envoyé à GitHub
- Pull requests : celles qui sont assignées ou à relire viennent en premier. Un choix ne recharge plus le panneau, dans Projet non plus
- Conteneurs et ports : le port d'un conteneur d'une autre machine n'ouvre plus la mauvaise page, les demandes d'ouverture s'affichent une à une
- Fenêtres : flèches dans la barre latérale (Volchan's Herd, Conteneurs), Entrée pour l'action principale, jamais pour supprimer, et champ actif visible
- Stats : une mesure choisie s'affiche, ou dit pourquoi elle n'est pas lue
- Mac : une notification signale des terminaux sans accès au trousseau, avec la commande qui répare
- Accueil : chaque mod dit ce qu'il fait, un échec de lecture propose Réessayer, et l'écran se rouvre depuis Général > Accueil > Ouvrir
- Fond d'écran : nouvelle image par défaut (Centaurus A). Une image ou une couleur choisie reste

## 1.0.0-beta.2
- Mises à jour : le canal (stable, version candidate, bêta, alpha) se choisit dans la fenêtre
- Erreurs : un bouton copie l'erreur et ses détails depuis les fenêtres. Les dossiers personnels, machines, adresses, dépôts et clés reconnus sont masqués avant la copie
- Revive : une session peut être choisie, reprise et dérivée quand un espace d'une autre machine est affiché. Une session dérivée s'ouvre toujours sur cette machine
- Revive : une session sans panneau s'ouvre en aperçu, la fenêtre ne se ferme plus sans rien dire
- Conteneurs : un nom long reste dans la boîte de confirmation

## 1.0.0-beta.1
- Mises à jour : les notes de la version installée et des précédentes restent lisibles après la mise à jour
- Mises à jour : la fenêtre des mises à jour de mods n'existe plus, les mods fournis se mettent à jour avec le setup. Un mod ajouté à la main reste à la charge de la personne
- Mises à jour : la vérification de signature ne reste plus bloquée sous Windows
- Revive 0.23.1 : fenêtre en deux colonnes, les sessions à gauche, la session choisie et ses actions à droite
- Ports : la liste se met à jour plus vite
- Pull requests : un lien ouvre le dépôt. Dans Pull requests et Projet, le lien est placé après le bouton d'actualisation
- Règles par dossier : un message quand Node.js manque. Un lien dont l'ouverture échoue n'est ni perdu ni ouvert deux fois
- Installation : lancée deux fois, elle garde l'écran d'accueil et l'opacité par défaut
- Disposition : un bloc retiré ne revient plus après une mise à jour

## 2026.12.27.2
- Ports : les ports qu'un programme a choisis s'affichent aussitôt, ceux que le système donne au hasard sont repliés dans un compteur. Un clic le déplie, un autre redirige et garde un port
- Ports : un port déjà pris sur cette machine passe sur un autre numéro, les deux sont affichés. La carte dit pourquoi une machine ne donne pas ses ports
- Fichiers : les actions du clic droit sur un fichier d'une autre machine marchent de nouveau (application par défaut, Neovim)
- Barre d'état : le résultat d'un envoi ou d'une récupération Git s'affiche
- Calendrier : un message quand le lien d'une réunion ne s'ouvre pas

## 2026.12.27.1
- Nouveau système de versions : la prochaine version sera la 1.0.0. Cette mise à jour prépare le passage, il n'y a rien à faire
- Canaux : suivre les versions alpha, beta, rc ou stable avec configure.py --channel. Stable par défaut
- Mises à jour plus sûres : une mise à jour coupée se répare à la suivante, un serveur muet ne la bloque plus, revenir à une version n'empêche plus les suivantes
- Installation et désinstallation : la sauvegarde marche pendant que Herdr tourne, les réglages Claude Code et les profils du shell sont rendus comme ils étaient, un dossier personnel qui porte le nom d'un mod n'est plus touché
- Lisibilité : textes secondaires et erreurs plus clairs, même en-tête et même bouton de fermeture dans toutes les fenêtres
- Commandes lentes : une limite de temps et un message clair à la place d'une attente sans fin ; les données déjà lues restent affichées
- Liens : ils suivent le navigateur choisi dans Règles par dossier, dans tous les mods
- Sécurité : une page demandée par une autre machine attend un clic avant de s'ouvrir, l'adresse d'un port de conteneur est vérifiée avant l'ouverture
- Un avertissement quand la version de Herdr est plus récente que celle testée avec le setup
- Pour contribuer : configure.py --dev installe un clone dans Herdr et suit chaque enregistrement, --patch enregistre un changement fait à un mod externe

## 2026.12.26.7
- La documentation dit « cette machine » partout, comme l'interface.

## 2026.12.26.6
- Les relectures en attente s'ouvrent dans une fenêtre au centre de l'application. Une relecture fantôme n'apparaît plus après un redémarrage (numéro de processus réutilisé). Les machines injoignables ne clignotent plus dans la liste. « cette machine » partout à la place de « cet ordinateur ».

## 2026.12.26.5
- Mise en page : une mise à jour (--update, --add, --remove) ne déplace plus jamais un bloc déjà en place ; elle ajoute seulement les nouveaux blocs et retire ceux des mods supprimés
- Docs : captures remises à jour sur l'interface actuelle (Revive, suivi des temps, DevPod, Reviews, conteneurs, calendrier, vue d'ensemble, fond d'écran)

## 2026.12.26.4
- Règles par dossier : les onglets listent toutes les machines qui ont Claude Code dès l'ouverture ; au-delà de 4 machines, les choix de machine deviennent une liste déroulante
- Règles par dossier : « Tester un dossier » a un titre et une explication, ne propose que les machines qu'une règle nomme, et disparaît quand l'onglet n'a aucune règle

## 2026.12.26.3
- Règles par dossier : chaque règle s'affiche sur la machine qui la garde. L'onglet d'une machine distante ne montre que ses comptes Claude ; les navigateurs des liens, dossiers distants compris, se règlent dans l'onglet de cette machine
- Règles par dossier : une règle peut désormais choisir le compte ~/.claude d'une machine (il était confondu avec « Par défaut »)

## 2026.12.26.2
- Une seule fenêtre : Volchan's Herd passe à 7 sections (Aperçu, Mods, Agents, Règles par dossier, Apparence, Mises à jour, Général), Mises à jour intégrée avec une pastille sur le rail, Navigateurs et Comptes Claude réunis dans Règles par dossier, Désinstaller toujours accessible dans Général
- Aperçu : ce qui reste à faire, puis l'état du setup en 4 lignes (version, agents, connexions, Revive)
- Plusieurs machines : installer avec la même sélection qu'une autre machine (--like, ou un bouton dans l'accueil), Général dit ce qui suit l'espace sur chaque machine distante
- Mise en page : la colonne vide « Clean up branches » ajoutée par erreur à droite disparaît

## 2026.12.26.1
- Premier lancement guidé : la fenêtre Volchan's Herd s'ouvre une fois après l'installation, agents déjà réglés, mods conseillés précochés, un seul bouton
- Mods réversibles : une case Installer et un bouton Retirer sur chaque mod (ses réglages sont gardés), Plus tard et Jamais disparaissent, Réglages ouvre la fenêtre du mod avec un retour vers Volchan's Herd
- Agents et comptes Claude : Agents ne montre que les agents, les comptes et les règles par dossier vivent dans Comptes Claude, page affichée seulement là où Claude Code est trouvé
- Moins d'interruptions : plus de boîte à l'ouverture d'un espace distant, ni de demande quotidienne pour les capteurs, Programme du jour derrière un réglage
- Installeur : anglais hors système en français, récapitulatif final, retrait d'un mod (--remove), dossier du setup disparu signalé avec la commande pour le remettre
- Prérequis calculés sur chaque machine (ce Mac, ce PC, cette machine) avec la commande d'installation, calendrier sur Outlook par défaut sur PC, vocabulaire unifié, page Installation dans la doc
- Ports : une relecture Plannotator évite les plages de ports réservées par Windows

## 2026.12.25.2
- Comptes Claude par dossier : une page Comptes Claude dans Volchan's Herd (un compte par dossier, sous-dossiers compris, machines distantes aussi, avec un explorateur de dossiers), « Compte Claude… » dans le menu d'un espace, le choix dans Agents ; les autres outils qui choisissent déjà le compte sont repérés et gardés, une session Claude Code en cours garde son compte
- Relectures : les relectures Plannotator en attente sur toutes les machines, dans un bouton du rail, avec une marque violette sur leur espace ; chaque relecture prend un port libre et passe par le mod des ports
- Nettoyage des branches : depuis le menu d'un espace, supprimer les branches fusionnées, les branches disparues du distant et les vieux worktrees, les sûres cochées
- Code typé avec JSDoc et vérifié par tsc, tests ajoutés pour la logique des mods, dialogues qui défilent quand le contenu dépasse la fenêtre

## 2026.12.25.1
- Windows : la garde du core démarre aussi le core à l'ouverture de session quand aucun ne tourne, pour reprendre les sessions sans ouvrir Herdr d'abord.

## 2026.12.24.3
- Comptes Claude Code : une mise à jour garde les comptes décochés dans Volchan's Herd, au lieu de leur remettre les réglages du setup.

## 2026.12.24.2
- Navigateurs : un navigateur par défaut par machine et des exceptions par dossier (sous-dossiers compris, par type de lien : liens Claude, Plannotator, ports), page Navigateurs dans Volchan's Herd avec les icônes des navigateurs trouvés, « Navigateur… » dans le menu d'un space, BROWSER exporté pour gh et les autres outils
- Comptes Claude Code : le setup va dans chaque compte trouvé (dossier par défaut, ~/.claude-*, profils shell, programs.json), à cocher dans Volchan's Herd › Agents ; la barre de session nomme le compte quand il y en a plusieurs
- Temps : Atiméüs appelé depuis cet ordinateur, commentaires rédigés sur le space lié ; réglages Agent avec un compte par rangée et son état, ouverture immédiate ; connexion Claude expirée signalée avec « Se reconnecter »
- Ports : les serveurs Linux détachés de leur terminal Herdr (Plannotator) sont redirigés

## 2026.12.24.1
- Sécurité : clé de l'éditeur vérifiée par sa partie publique, fusion exacte du commit relu, versions plus anciennes refusées, tâche Windows sans code modifiable en admin, page HTML distante servie derrière un jeton, copies scp en SFTP.
- Mises à jour : modifications du setup gardées dans les mods renommés, fichiers retirés supprimés, désinstallation possible après une première installation, Python 3.9 et Herdr 0.1.21 minimum.
- Fenêtres de réglages natives de Herdr (Échap ou clic à côté pour fermer).
- Ports : seuls les programmes lancés dans un terminal Herdr sont redirigés, pastille rouge pour un port déjà pris.
- Correctifs : calendrier sur Mac Intel et événements après minuit, barre de défilement de filetree, Azure CLI sous Windows, typographie française, git-graph en français, revive 0.20.1.
- Open source : licence MIT, guide de contribution, code de conduite, politique de sécurité, modèles d'issues et de PR.

## 2026.12.23.3
- Images : l'image du setup entier refaite sur des données fictives, avec Containers et des notes qui ne traversent plus le texte
- Temps : la fenêtre de réglages est assez haute quand la carte « aucun space lié » tient sur deux lignes

## 2026.12.23.2
- Conteneurs : le mod docker devient containers, détecte OrbStack, Docker Desktop ou Docker Engine, avec la bonne icône, la version et les mises à jour de chaque moteur
- Réglages : un bloc Mod settings dans Volchan's Herd › Mods ouvre les réglages de chaque mod ; les fenêtres de réglages du calendrier, des stats et de timesheet suivent le même modèle, enregistrement immédiat
- Calendrier : heures de travail réglables, la frise suit la plage, « Journée terminée » après la fin
- Terminal : clic droit avec Copier, Coller et Tout sélectionner (Maj+glisser dans Claude Code)
- Filetree : ouvrir un fichier distant avec l'app de cet ordinateur, les pages HTML par un tunnel SSH avec leurs styles et scripts
- Stats : seules les sondes compatibles avec la machine sont proposées (architecture, VM, conteneur), architecture affichée
- Mises à jour : la version publiée à côté de la pastille Publieur

## 2026.12.23.1
- Volchan's Herd : nouvelle fenêtre en volets (Aperçu, Agents, Connexions, Apparence, Revive, Mods, Machines), fond d'écran et opacité dans Apparence (aperçus légers, opacité gardée par les mises à jour), réglages de Revive, bouton Revive dans le rail
- Arborescence : déplacer un fichier en le glissant sur un dossier (un dossier survolé 1 s s'ouvre), dépôt vers une machine distante depuis Windows, « Modifier avec Neovim »
- Calendrier : « Plus de réunion aujourd'hui » au lieu de « Journée terminée », les événements sur la journée (congé) affichés dans la barre avec leur nombre

## 2026.12.22.10
- - Mises à jour : la fusion par agent tourne en arrière-plan ; sa sortie s'affiche dans une console colorée, avec un champ pour répondre à ses questions et son résumé à la fin
- Mises à jour : la fenêtre s'ouvre tout de suite sur le dernier état connu et liste tous les mods
- Revive : mise à jour 0.20.0 (tableau de reprise, instantanés de sessions, messages de redémarrage, fork dans un worktree Git, nouveaux agents, Windows)
- Revive : le cadre « Autres sessions » prend le même fond que les autres panneaux
- Doc de Mises à jour et de Revive refaite, avec de nouvelles captures

## 2026.12.22.9
- Revive : les messages de son moteur (erreurs, raisons, état des worktrees) s'affichent aussi en français
- Revive : une erreur survenue dès l'ouverture de la fenêtre n'est plus vide
- Mises à jour : la liste s'affiche dès que son dernier état connu est lu

## 2026.12.22.8
- Mises à jour : refonte de la fenêtre, plus grande ; une seule page pour les installations, liste groupée pour l'ordinateur qui publie
- Mises à jour : un bouton de fusion par mod, avec le contexte du mod pour l'agent
- Mises à jour : une fusion faite par l'agent s'affiche sans rouvrir la fenêtre
- Revive : passe à la version 0.20.0 de son origine, toujours en français et en anglais

## 2026.12.22.7
- Mises à jour : seul l'ordinateur qui a la clé de signature du setup fusionne les mods externes ; les autres copies les reçoivent avec les mises à jour du setup
- Mises à jour : les fichiers modifiés localement, mods externes compris, sont listés même avant une nouvelle version, puis fusionnés à la mise à jour (avec un agent en cas de conflit)

## 2026.12.22.6
- Mises à jour : la fenêtre de l'agent qui résout un conflit prend 85 % de la fenêtre Herdr
- Mises à jour : la liste vérifie à nouveau d'elle-même chaque fois que l'agent s'arrête de travailler

## 2026.12.22.5
- Windows : une tâche à l'ouverture de session relance le core Herdr dans la session du bureau quand une connexion SSH l'a démarré avant (installée avec une seule demande d'autorisation, retirée à la désinstallation)
- Mises à jour : « Résoudre avec… » ouvre l'agent dans une fenêtre au-dessus de Mises à jour, qui reste ouverte ; une barre indique quand la consigne est envoyée

## 2026.12.22.4
- Stats : la carte prend la hauteur de son contenu, les processus restent visibles avec plusieurs disques
- Documentation : captures des stats et de la fenêtre Mises à jour refaites, texte de la fenêtre Mises à jour corrigé

## 2026.12.22.3
- Stats : une ligne par disque dans la carte (C:, D:…), l'IP locale dans une pastille qui la copie d'un clic

## 2026.12.22.2
- Mises à jour : le panneau de détail défile, le code d'origine s'affiche en entier
- Mises à jour : « Résoudre avec » ouvre l'agent dans une fenêtre au-dessus de l'onglet, sur l'ordinateur où tourne Herdr
- Mises à jour sous Windows : chemins de fichiers avec /, la protection contre les chemins hors du mod fonctionne

## 2026.12.22.1
- Documentation complète en anglais et en français : README avec toute l'installation, une page par mod, captures et image du setup
- Windows et Linux : raccourcis par défaut de Herdr (Ctrl+Maj…), Ctrl+Maj+R pour Revive, Ctrl+Maj+A pour les titres automatiques ; Ctrl+Entrée enregistre la feuille de temps
- Fond d'écran : gardé lors des mises à jour, sélecteur de fichiers sous Linux, réglage depuis la fenêtre Volchan's Herd
- Textes en français dans la barre de session, les spaces, l'arbre de fichiers, Revive, les titres automatiques et d'autres mods
- Revive suit sa source d'origine : ses mises à jour passent par la fenêtre Mises à jour, icônes incluses
- Message clair quand le dépôt du setup est inaccessible

## 2026.12.20.22
- Installation des mods : compteur sur les mods choisis seulement (les mods de base viennent du cache local), liste triée dès l'ouverture
- Installation dans le terminal : une ligne par mod externe, téléchargé ou déjà téléchargé

## 2026.12.20.21
- Installation des mods : la liste suit le déroulé réel (mods fournis avec le setup d'abord, puis les téléchargements dans leur ordre), avec un compteur « Téléchargement 4 sur 11 »

## 2026.12.20.20
- Volchan's Herd : le bouton « Installer » enregistre aussi les agents cochés, la page ne redemande plus l'agent après l'installation
- Installation des mods : chaque mod affiche son propre état (en attente, téléchargement, téléchargé, installation), plus de statut qui saute d'un mod à l'autre
- Volchan's Herd : « cette machine » au lieu de « ce Mac » sous Windows et Linux

## 2026.12.20.19
- Volchan's Herd : bouton « Désinstaller le setup » qui remet la config d'avant le setup, sans rien effacer (la config retirée est gardée à côté)
- Fenêtres de réglage : le voile couvre toujours toute la fenêtre Herdr, même après un redimensionnement
- Fenêtres de réglage : ouverture directe depuis la barre latérale, plus de clignotement noir
- Fenêtres de réglage : le voile passe d'une fenêtre à l'autre, plus de clignotement entre deux réglages

## 2026.12.20.18
- Installation des mods : l'écran d'installation reste affiché jusqu'au clic sur Suivant, une fois tous les mods installés

## 2026.12.20.17
- Installation des mods : le statut ne saute plus d'un mod à l'autre, tous les mods avancent ensemble avec l'étape en cours (téléchargement, installation)

## 2026.12.20.16
- Calendrier : la fenêtre de début de journée attend la fermeture des réglages au lieu de s'ouvrir par-dessus
- Calendrier : ajouter le premier calendrier affiche la journée à la fermeture des réglages

## 2026.12.20.15
- Fenêtres de réglage : une seule à la fois, les voiles ne s'empilent plus
- Calendrier : l'adresse publique Google Agenda est acceptée, avec un message clair si l'agenda n'est pas public

## 2026.12.20.14
- Calendrier : étapes exactes pour l'adresse iCal de Google Agenda, Outlook.com, Outlook pro sur le web et iCloud
- Calendrier : une adresse Google publique collée est signalée comme telle, avec l'adresse secrète à copier à la place
- Catalogue : la description du calendrier cite Google Agenda, Outlook et iCloud

## 2026.12.20.13
- Mises à jour : plus de bloc « À configurer », l'icône des réglages le signale déjà

## 2026.12.20.12
- Installation des mods sous Windows : plus de fenêtres PowerShell qui s'ouvrent par-dessus Herdr
- Calendrier : la fenêtre de configuration ne s'ouvre plus d'elle-même au premier lancement
- Volchan's Herd : la section « Base du setup » devient « Sauvegarde du setup précédent »

## 2026.12.20.11
- Installation des mods : tous les mods choisis s'installent en une seule passe, avec une seule sauvegarde
- Installation des mods : l'avancement survit au rechargement de Herdr, la fenêtre Volchan's Herd se rouvre pour le suivre
- Mise à jour : seuls les fichiers modifiés sont réécrits, les mods inchangés ne se rechargent plus
- Mise à jour : les modifications locales des mods du setup sont conservées, les conflits se résolvent avec un agent
- Journal des modifications en français et en anglais, affiché dans la langue du setup
- Relecture : orthographe et formulations corrigées dans tous les mods du setup

## 2026.12.20.10
- Installation : choix de la langue avec les flèches ↑ ↓ puis Entrée (Windows, macOS, Linux)
- README : commande d'installation Windows en une ligne, qui passe aussi quand les scripts PowerShell sont bloqués

## 2026.12.20.9
- Volchan's Herd : nouveau nom du setup, fenêtre de configuration (agents, mods optionnels, réglages) ouverte depuis la barre latérale ou Mises à jour
- Installation : la base seule, la suite dans Herdr ; sauvegarde de la config d'avant gardée pour de bon ; langue français ou anglais
- Agents : le setup détecte les agents de code installés, choix des agents utilisés et du principal ; « Résoudre avec » propose l'agent choisi
- Mods externes : téléchargés depuis leur origine, avec les modifications du setup appliquées par-dessus
- Mises à jour : les fichiers du setup modifiés ici sont gardés et fusionnés ; en cas de conflit, rien n'est modifié et un agent fusionne
- Saisie des temps : le mod temps devient timesheet, données et réglages gardés
- Textes en français et en anglais dans tous les mods du setup

## 2026.12.20.8
- Fichiers : après une mise à jour du setup, l'onglet Fichiers est de nouveau celui ouvert par défaut (plus Git)

## 2026.12.20.7
- Pages de Claude Code : seule une publication ouvre une page, plus la simple lecture d'un artefact

## 2026.12.20.6
- Mises à jour : « modifications du setup » au lieu de « modifications à toi »

## 2026.12.20.5
- Mises à jour : plus de pastille « en premier » sur le setup

## 2026.12.20.4
- Mises à jour : la liste s'affiche en une fois, sans clignotement
- Setup : vérifié toutes les 10 minutes au lieu d'une fois par heure
- Mac : affiche sa version publiée comme les autres machines

## 2026.12.20.3
- Mises à jour : liste instantanée, vérifications en parallèle (moins d'une seconde), une erreur ne vide plus la liste
- Mises à jour : catalogue des mods du setup, avec Installer, Plus tard et Jamais

## 2026.12.20.2
- Artefacts ouverts une seule fois, à leur première publication, plus à chaque révision

## 2026.12.20.1
- Pages de Claude Code (artefacts, plannotator) ouvertes sur la machine qui affiche Herdr, quelle que soit la machine distante
- Statistiques : LibreHardwareMonitor installé par winget pour toute la machine est bien reconnu

## 2026.12.19.11
- Mises à jour : les mods à jour s'ouvrent aussi (origine, version copiée, modifications du setup)

## 2026.12.19.10
- Mises à jour : nouvelle fenêtre en deux volets, liste à gauche, détail et code à droite
- Mises à jour : plus jamais besoin de redémarrer Herdr après une mise à jour
- Design système du setup (DESIGN.md) suivi par tous les mods

## 2026.12.19.9
- Pull requests : suit le dépôt du terminal actif, même dans un seul space
- Pull requests : plus d'ancienne liste affichée sous « Pas de dépôt git »

## 2026.12.19.8
- Projet : le bloc ne se referme plus quand GitHub limite les requêtes ou qu'une mise à jour échoue ; il garde ses dernières données ou affiche l'erreur

## 2026.12.19.7
- Projet : le bloc réapparaît après un redémarrage ou une mise à jour qui l'avait laissé masqué

## 2026.12.19.6
- Projet : quand gh n'est plus connecté, le bloc affiche « GitHub déconnecté » avec un bouton « Se reconnecter »

## 2026.12.19.5
- Calendrier : les très gros agendas Google (plusieurs Mo) se lisent aussi ; au-delà de 8 Mo, un message le dit

## 2026.12.19.4
- Calendrier : les gros agendas iCal (Google) ne restent plus bloqués sur « Lecture de l'agenda »

## 2026.12.19.3
- Calendrier sur tous les OS : fenêtre de setup avec plusieurs sources (Calendrier macOS, Google Agenda, adresses iCal, Outlook classique), choix des agendas, alertes et son
- Layout : les blocs calendrier et stats des mods non installés sont bien retirés

## 2026.12.19.2
- Versions signées : les installations vérifient la signature avant de se mettre à jour
- auto-title : empreintes du binaire figées dans le mod

## 2026.12.19.1
- Stats plus rapides (fréquence 1-5 s), icônes d'état fixes à la place des spinners, corrections de sécurité et moins de polling

## 2026.12.18.9
- Glisser-déposer : pas de surbrillance ni de carte au survol (calendrier, stats, agents) pendant un déplacement.
- Calendrier : la carte de la journée prend toute la largeur de l'île, avec une petite marge.
- Disposition : Pull requests en tête de la colonne de droite.

## 2026.12.18.8
- Notifications : les toasts Herdr reprennent le style des alertes calendrier (tuile d'icône teintée, titre sur le texte, bouton Ouvrir, barre du temps restant en bas).
- Notifications : plus de double bordure ; toasts et alertes calendrier au même rayon de 8 px, que suit la barre.

## 2026.12.18.7
- Calendrier : une île à droite de la barre du haut, de la largeur de la colonne de droite ; rendez-vous en cours ou suivant, temps restant, frise de la journée, la journée complète au survol. La date quitte la barre du haut ; le bloc Aujourd'hui quitte la colonne.
- Calendrier : popup « Programme du jour » à la première utilisation du jour, et alertes de rendez-vous (10 min, 1 min, début, débordement) en bas à droite avec leurs propres sons macOS.
- Calendrier : le prochain rendez-vous d'un jour ouvré quand la journée est finie ou vide.
- Mises à jour : la fusion de disposition retire les conteneurs que le setup a supprimés.

## 2026.12.18.6
- Agents dans la barre d'état : puces des agents qui demandent, ont fini ou tournent ; la liste complète au survol, au-dessus de la barre. Le bloc Agents quitte la disposition.
- Stats machine (CPU, RAM, disque) en mini-jauges dans une île à gauche de la barre du haut, de la largeur de la colonne de gauche ; le bloc Cette machine quitte la disposition.
- L'île Fichiers / Changes / Git se déplace en la tirant par ses boutons ; curseur main sur les onglets.
- Rail : l'icône Docker revient après un changement de disposition.
- Mises à jour : la fusion de disposition suit les blocs que le setup déplace dans une nouvelle colonne et retire ceux qu'il a supprimés.

## 2026.12.18.5
- Les mises à jour gardent la disposition de chaque machine (blocs déplacés, tailles) : seuls les réglages du setup, ses nouveaux blocs et les blocs de mods retirés changent

## 2026.12.18.4
- Glisser-déposer des blocs des colonnes latérales par leur en-tête, d'une colonne à l'autre : un squelette montre où le bloc atterrit, un fantôme suit la souris

## 2026.12.18.3
- Projet : un pré-check de 0,5 s affiche le bloc dès qu'un dépôt pas encore vu a un projet, avant le chargement complet

## 2026.12.18.2
- Ports : ouvre sur le Mac les liens envoyés par une machine distante (artefacts Claude Code)

## 2026.12.18.1
- Pull requests : une seule requête GitHub légère (3 points au lieu d'environ 300 par rafraîchissement) ; le bloc n'épuise plus le quota de l'API GitHub et ne reste plus vide
- Pull requests : erreurs dans une carte au-dessus de la dernière liste (orange quand GitHub limite les requêtes, rouge sinon) ; un check lancé deux fois n'apparaît qu'une fois (un ancien échec ne met plus la CI en rouge)
- Pull requests, Projet : le compteur de rafraîchissement compte les secondes, garde le dernier succès (orange après un échec), largeur fixe en police mono
- Projet : s'affiche tout de suite avec « Chargement… » pour un dépôt connu pour avoir un projet, au lieu d'apparaître d'un coup quand GitHub répond
- Projet, Temps, Stats, Ports, pied du bloc Docker : les blocs glissent (220 ms) quand ils apparaissent, disparaissent ou changent de taille

## 2026.12.17.1
- Nouveau mod Projet GitHub ; une mise à jour propose les nouveaux mods (Installer, Plus tard, Jamais) et tout mod du setup s'installe après coup ; correctifs Windows (stats, Neovim, ports)

## 2026.12.12.4
- Fichiers (filetree) : la suppression fonctionne sous Windows (Corbeille) et Linux (corbeille du bureau, gio) ; avant, elle déplaçait vers la ~/.Trash de macOS
- Git (git-graph) : les dépôts sont trouvés sous Windows (le find.exe de Windows s'exécutait à la place de find)
- Visionneuse de fichiers : les anciennes copies sont aussi nettoyées sous Windows
- Icônes de fichiers : les dossiers dont le nom contient une espace ou une ' s'affichent dans la liste sous Windows
- Ports : la redirection fonctionne sous Windows avec le ssh de Git (l'OpenSSH de Windows n'a pas de control master)
- Fond d'écran, DevPod : sélecteurs de fichiers et de dossiers Windows
- Temps : se lance avec python quand python3 est le raccourci du Microsoft Store

## 2026.12.12.3
- Windows, Linux : les boutons de fenêtre sont des feux tricolores en haut du rail, comme sous macOS (fermer, réduire, agrandir ; symboles au survol) ; le rail y fait aussi 78 px, feux centrés sur la barre d'onglets
- Barre du haut : la boîte des commandes ne déborde plus sous Windows ; le raccourci s'affiche « Ctrl ⇧ P »
- Rail : en y revenant pendant qu'il se replie, il se rouvre
- Installation depuis PowerShell 7 : Herdr passe au layout islands (l'étape échouait sur les guillemets du JSON)
- Les notes de mise à jour gardent leurs accents sous Windows

## 2026.12.12.2
- Barre de session : l'installeur ajoute son plugin Claude Code (session-bar@herdr-setup, une copie avec le correctif Windows de la PR #4 de cybertron288/herdr-mods) ; sous Windows, l'original écrivait les jauges dans C:\c\Users\… et la barre restait vide
- Mise à jour du setup : les mods écartés ne sont plus copiés puis supprimés (un Herdr ouvert les chargeait et Windows échouait avec « directory not empty »)
- Mise à jour du setup : un mod écarté pendant que Herdr est ouvert est supprimé avec plusieurs essais ; les erreurs dans Mises à jour gardent leurs accents ; deux lancements dans la même seconde ne partagent plus un dossier de sauvegarde
- README : note Windows pour la barre de session (ancien plugin à désinstaller, C:\c à supprimer, chemins avec /)

## 2026.12.12.1
- Installeur Windows : installer Git ou Python ne finit plus en dépassement de profondeur d'appels (l'assistant winget s'appelait lui-même)
- Installeur Windows : l'absence de fenêtre Herdr ouverte ne fait plus échouer l'installation sous Windows PowerShell 5.1
- Installeur Windows : les messages accentués ne sont plus abîmés sous Windows PowerShell 5.1 (script enregistré en UTF-8 avec BOM)

## 2026.12.11.14
- Pull requests : une CI en cours tourne (spinner), une CI en attente est un anneau fixe
- Pull requests : lignes compactes (une ligne de 26 px par PR : point de CI, numéro, titre, puis conflit, commentaires, auto-merge, vote et initiale de l'auteur en icônes) ; en-têtes de section plats ; la carte au survol garde le détail

## 2026.12.11.13
- Code mort : suppression de l'écriture de space.colors, du drapeau sidebar.collapsed, de vieux commentaires sur la transparence, d'imports de layout inutilisés et de 3 icônes inutilisées ; dossiers git des spaces sans l'ancien shim ; un seul lanceur Python dans Mises à jour (la vérification d'état reçoit aussi le PATH de brew)
- Docker : l'export de volume ne monte que ~/docker-exports, n'écrase jamais rien (nom daté) et rend l'archive à l'utilisateur ; règle sudo refusée sauf si le vrai binaire de docker et son dossier appartiennent à root et ne sont pas modifiables par les autres
- Garde ssh de DevPod : garde un ~/.ssh/config en lien symbolique et crée son fichier temporaire avec les permissions finales ; Mises à jour ignore les chemins d'origine qui sortiraient du dossier du mod
- Balayage des onglets : ignore les défilements sous-pixel et horizontaux ; la recherche de Fichiers relance un scan quand de nouveaux fichiers arrivent pendant un scan ; la confirmation de commit de Modifications ne passe plus à un autre space ; Pull requests garde sa clé pendant un premier chargement lent
- Barre du haut : une seule vérification du setup à la fois, un échec réessayé dans 5 minutes au lieu de chaque minute ; suppression d'un import d'image, d'une icône de barre latérale et du cas recheck=true inutilisés
- Temps : un outil que Claude n'avait pas à utiliser est journalisé et signalé au lieu d'interrompre l'enregistrement ; un rafraîchissement raté de la liste des tâches est réessayé dans une heure ; tasks.json n'est jamais commité ni publié
- Pull requests : approuver ou rejeter est refusé quand la PR a reçu de nouveaux commits depuis son affichage ; modes de merge relus au moment du merge ; les PR personnelles récupérées par auteur au-delà de 100 PR ouvertes ; « qui suis-je » en cache 10 min ; un échec de vérification des droits Azure n'est pas mis en cache ; les URL Azure encodent les noms de projet
- Publication du setup : un commit raté restaure vraiment VERSION/CHANGELOG/source ; un lancement termine le push, le tag et la release d'un lancement précédent même sans upstream ; les notes de version passent par le scan des données personnelles
- Fichiers : « Envoyer à l'agent » depuis le menu remet le presse-papiers en place (le panneau l'envoie) ; la surveillance de l'activité de Claude réessaie au lieu de s'arrêter à la première erreur
- Onglets : un balayage du trackpad passe un seul onglet au lieu de plusieurs ; la place du bouton + est gardée, le dernier onglet ne déborde plus ; glisser un onglet qui vient de se fermer ne lève plus d'erreur
- Menu du space : un seul appel git au lieu de deux pour savoir si le space est un worktree
- Menu du space : un clic dans les 400 ms après l'apparition des lignes de worktree est ignoré au lieu de toucher la ligne qui vient de s'insérer
- DevPod : les requêtes font la queue, deux clics rapides s'exécutent tous les deux
- Garde ssh de DevPod : ~/.ssh/config réécrit de façon atomique en gardant ses permissions ; un hôte sans --user est laissé tel quel au lieu de planter
- Réglages du temps : les enregistrements s'exécutent l'un après l'autre, des clics rapides sur ± ne perdent plus de valeur
- Temps : la vérification de l'enregistrement tolère le format de quantité et l'espacement des commentaires envoyés par Claude (plus de faux « appel(s) non demandé(s) »)
- Mises à jour : un fichier supprimé d'un côté et modifié de l'autre laisse une note .CONFLICT qui bloque l'application jusqu'à sa résolution
- Pull requests : seuls les dossiers de l'onglet actif choisissent le dépôt (pas de PR d'un autre space) ; Azure : l'état des reviews vues est gardé par dépôt (« Nouvelle review » n'est plus perdu), les noms de projet et de dépôt avec des espaces fonctionnent
- Mises à jour : respecte un dossier Herdr personnalisé, upstream.json écrit de façon atomique
- Publication du setup : identité gh vérifiée avant toute modification de fichier, fichiers de version restaurés après un commit raté, un push raté est réessayé à la publication suivante, gh trouvé depuis la fenêtre Mises à jour, une publication bloquée montre ce qu'elle a trouvé ; l'onglet de conflit Claude fonctionne sans zsh et avec un dossier personnalisé
- Barre de session : plus de sondage git toutes les 8 s quand la fenêtre est masquée
- Calendrier : plus de lecture de l'app Calendrier chaque minute quand la fenêtre est masquée
- Mises à jour de Docker : vérifiées une fois par heure et par machine (changer de space réutilise la réponse) ; après une mise à niveau apt/dnf, la vérification attend 3 minutes au lieu de voir l'ancienne version
- DevPod : les logs au-delà de 400 lignes ne sautent plus en bas chaque seconde ; le sondage des workspaces ne se chevauche jamais et se met en pause quand la fenêtre est masquée
- Git (git-graph) : plus de rafraîchissement toutes les 15 s quand la fenêtre est masquée
- Fichiers : avec une surveillance de dossier active, le rechargement complet a lieu une fois par minute au lieu de toutes les 10 s, et jamais quand la fenêtre est masquée ; surveillances périmées annulées ; un seul scan de recherche à la fois ; index de recherche distant rafraîchi
- Temps : cache devpod lu toutes les 10 minutes au lieu de chaque minute, état devpod demandé une fois par minute, une machine absente est réessayée au rafraîchissement (plus de « Connexion… » bloqué)
- Pull requests : identité, modes de merge et droits en cache une heure, une seule liste de PR par rafraîchissement (GitHub 6 appels → 2, Azure 2 listes → 1), pas de rafraîchissement quand la fenêtre est masquée
- Spaces : vérification de branche sans parcourir les fichiers non suivis, un seul rev-parse en cache par emplacement au lieu de deux par vérification
- Spaces : recherche des nouveaux spaces et des commandes terminées chaque seconde au lieu de 4 fois par seconde, et pas quand la fenêtre est masquée
- Spaces : suppression de rowHeight, MARK/fill, glyph et tone inutilisés
- Menu des îles : suppression des entrées pane et global (seuls les onglets et les spaces ouvrent ce menu)
- Onglets : suppression de la mémoire de panneau par space, inatteignable, et d'un import inutilisé
- Chrome : suppression de la barre sans props inatteignable, de toggleSidebar, button(), updatesRow et de la vérification du setup inutilisée du Mac source (un lancement Python chaque minute)
- Suppression de 29 icônes inutilisées (chrome, docker, devpod)
- Pull requests : suppression de dot/ciDot inutilisés et de la détection de côté qui échouait toujours (l'île est toujours à droite)
- Stats : seule la carte de machine affichée par la disposition est gardée (-85 lignes, plus de lectures Claude cachées toutes les 4 s), pas de lectures qui se chevauchent, plus de chiffres périmés d'une machine après un changement de space
- Suppression du code mort de transparence et de fond d'écran dans 12 mods (rien n'écrit backgrounds.seeThrough) ; la couleur atténuée du pane principal suit désormais un changement de thème
- Suppression des mods morts : terminals-bar-edited, islands-workspace-status, sysstats, claude-quotas (dans aucune disposition, ouverts par rien)
- Temps : un space peut être lié à plusieurs projets
- Temps : une erreur de connecteur ne remplace plus la liste des projets (validée avant écriture, liste inutilisable réessayée toutes les heures)
- Windows et Linux : réduire, agrandir et fermer à l'extrémité droite de la barre du haut (le layout islands masque la barre de titre)
- Retour arrière sur les contrôles de fenêtre dans la bande d'onglets (leur place est dans la barre du haut)
- Onglets : contrôles de fenêtre dessinés au bout de la bande d'onglets sous Windows et Linux (le layout islands ne plaçait jamais la carte d'actions)
- Fond d'écran : ne supprime que les fichiers copiés par cette fenêtre (vérification stricte du nom)
- Temps : claude tourne sans outils intégrés (les résumés aussi, sans aucun MCP) et s'arrête sur un outil non demandé, le démarrage garde config.json, Cmd-Entrée suit le bouton visible (confirmation de suppression)
- Export du setup : le scan repère les jetons et les clés privées, les chemins personnels en majuscules et sous Windows, les mots accentués de la liste noire, et les notes -m
- Modifications : une seule surveillance de dossier à la fois (plus d'empilement à chaque changement de pane), un rafraîchissement demandé en cours de route relance, le commit demande avant d'ajouter des fichiers non suivis
- Pull requests : les actions visent le dépôt de la liste affichée, merges fixés sur le commit de tête affiché, actions inconnues refusées, plus de rechargements empilés, la confirmation de merge expire
- Ports : plus de fuite de connexion ssh sur un socket périmé, cible passée sans interpolation shell, master fermé quand une machine part
- Docker : règle NOPASSWD sûre (docker appartenant à root seulement, vérification visudo, avertissement root), export de volume qui fonctionne, rafraîchissement après les actions de contexte/Desktop et Retour
- Mises à jour : les détails sont préparés dans un dossier temporaire (n'efface plus un conflit en cours de résolution), seul le mod mis à jour est commité

## 2026.12.11.12
- Mod Docker, titres d'îlots unifiés, onglets Changes et Git sans bordure

## 2026.12.11.11
- Mises à jour : le badge ne compte que les mises à jour à installer ; son icône est neutre à zéro

## 2026.12.11.10
- L'état de disposition à l'exécution n'est plus suivi ; l'état du setup ignore les fichiers que l'export ne publie jamais

## 2026.12.11.9
- Redesign complet : rail et drawer, barre du haut, colonnes, dialogues, toasts

## 2026.12.11.8
- Installation faisable par un agent : aucune question hors terminal, code 2 et ligne ACTION quand il faut la personne
- Nouveau --doctor : diagnostic JSON des prérequis et de ce qui manque à chaque mod
- INSTALL.md réécrit en procédure pour agent

## 2026.12.11.7
- Vérification du setup : un setup.json absent se lit comme null, pas comme une erreur

## 2026.12.11.6
- L'état du setup dans la barre latérale se rafraîchit chaque minute sur le Mac source

## 2026.12.11.5
- Mises à jour affiche toujours le setup : Publier sur le Mac source, Mettre à jour ou l'erreur sur les copies installées

## 2026.12.11.4
- La mise à jour du setup se fait dans la fenêtre Mises à jour, sans ligne ni fenêtre séparée

## 2026.12.11.3
- Mise à jour du setup : la ligne de la barre latérale disparaît quand aucun setup n'est installé

## 2026.12.11.2
- Mise à jour du setup : titre complet
- herdr-setup-export : pousse le tag de version

## 2026.12.11.1
- Première version
