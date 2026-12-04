# Spécification du jeu

Les mots en gras sont définis dans `GLOSSARY.md`. Les types sont dans `src/contracts.ts`.

## Le jeu en une minute

Nuitudiant·e revenu·e de 2046, le **joueur** arrive dans un musée aux souvenirs flous. Il voit trois **réussites** et un **fantôme**. En **reliant** deux œuvres de son **carnet**, il **retrouve** le fantôme : le souvenir se matérialise et une nouvelle **salle** naît, avec d'autres fantômes et d'autres réussites **dans l'ombre**. Un **lien** sans **recette** rapporte un **indice** qui désigne un fantôme. Dès 4 souvenirs retrouvés, il peut **inaugurer** son musée et le partager par une **invitation**. Le jury doit vivre une boucle complète en 5 minutes, le premier souvenir en moins de 60 secondes.

## Déroulé

1. **Intro** : carte de titre (emblème et « Ratiscope »), compte à rebours 2046 → 2026, puis quelques phrases qui posent le lore et l'objectif (retrouver 4 souvenirs pour ouvrir le musée aux Nuitudiants). Rien n'avance seul : une flèche ou un toucher fait avancer, « Passer » saute tout. Jamais d'urgence ni de peur d'oublier : les souvenirs sont flous, simplement.
2. **Hall d'entrée et tutoriel** : chaque nouvelle partie tire son hall (3 réussites, et un souvenir flou qu'on retrouve avec deux d'entre elles), à partir de la graine de la partie. Le tutoriel guide ce premier lien à chaque nouvelle partie, y compris après « Recommencer » ; « Passer le tutoriel » demande une confirmation et vaut pour cette partie ; le menu propose « Revoir l'intro et le tutoriel ».
3. **Lien** : toucher une œuvre amène devant elle et ouvre sa fiche. « Relier » en fait l'œuvre retenue (en bas au centre) ; la fiche d'une autre œuvre trouvée propose alors « Relier à « … » » (ou « Retenir celle-ci à la place »). On relie toujours depuis une fiche, pour avoir le temps de la lire. La caméra ne tourne jamais seule : fermer une fiche ramène au centre de la salle sans changer le regard.
4. **Retrouver** : tout ce qui est ouvert se ferme ; fil de lumière ; la caméra mène au souvenir où qu'il soit (fondu s'il est dans une autre salle) ; il se matérialise ; sa fiche affiche « Souvenir retrouvé » et son récit. « Continuer » mène face à la porte de la nouvelle salle, qui se déverrouille sous les yeux du joueur ; il y entre lui-même.
5. **Indice** : le fil se dissipe, le fantôme désigné (de préférence un fantôme qu'on peut retrouver tout de suite) grésille et clignote sur le plan, et deux mots de son cartel se révèlent. L'annonce donne une piste vers une œuvre qui lui manque, sans la nommer : son thème, puis sa salle, puis les deux (et si elle est encore dans l'ombre) ; « Gardez … » quand l'une des deux œuvres était la bonne. Elle reste jusqu'au lien suivant ; la toucher mène à la salle de la piste.
6. **Visite et découverte** : une réussite dans l'ombre reste éteinte (silhouette, halo au sol ; dans le carnet, titre caché et scintillement) tant que le joueur ne va pas la voir : la toucher l'allume, l'ajoute au carnet et ouvre sa fiche. Arriver dans une salle (porte, plan, carnet) place toujours au seuil, face à une œuvre. Après 60 s sans souvenir retrouvé ou 3 liens ratés d'affilée, un chemin de lumière au sol mène vers une œuvre utile.
7. **Inauguration et page du musée** : au 4ᵉ souvenir, une fois la porte ouverte, la fenêtre d'inauguration s'ouvre d'elle-même ; il n'y a pas de bouton « Inaugurer » : fermée sans nom, elle revient au souvenir suivant ou à la reprise de la partie. Le joueur nomme son musée et arrive sur la page du musée (plan, temps de visite, souvenirs retrouvés, réussites découvertes, ce qui reste en nombre, plaque, invitation à jour). « Continuer la visite » ramène au jeu ; le nom du musée, en haut à gauche, rouvre la page à tout moment. Le temps de visite n'est pas affiché pendant la partie, seulement sur la page du musée ; une ambiance sonore et des sons de lien, générés dans le navigateur, se coupent d'un bouton.
8. **Visite d'une invitation** : le musée est reconstruit à l'identique, en lecture seule, sans liens possibles. Bandeau « Vous visitez « nom » » et bouton « Créer mon propre musée ».
9. **Reprise** : la partie est sauvegardée dans le navigateur après chaque changement et reprise au chargement (sauf si l'adresse contient une invitation). Le menu propose « Recommencer », avec confirmation dans l'interface.

## Règles du cœur (`src/core`, `src/plan`)

Tout est déterministe : chaque tirage vient de `src/aleatoire.ts`, avec une graine dérivée de la graine de partie (`deriver(graine, 'salle', n)` par exemple). Jamais `Math.random`.

### Lier(a, b)
1. `a === b` → `refuse / meme-oeuvre`. `a` ou `b` hors du carnet → `refuse / hors-carnet`.
2. Une recette relie {a, b} :
   - son souvenir est déjà retrouvé → `deja-retrouve` ;
   - sinon → `retrouve`. Le souvenir rejoint `retrouves` (avec `depuis`) et le carnet, et une salle naît. Si le souvenir n'était encore dans aucune salle (découverte inattendue), il est posé dans la salle qu'il fait naître.
3. Aucune recette :
   - plus aucun fantôme dans le musée et plus de souvenir à placer → `refuse / musee-complet` ;
   - sinon → `indice`. Le fantôme désigné est, parmi les fantômes présents, de préférence un fantôme faisable tout de suite, celui qui maximise : 10 si `a` ou `b` est un ingrédient d'une de ses recettes, plus le nombre d'étiquettes qu'il partage avec `a ∪ b`. Égalités départagées par un tirage à graine dérivée de la paire. Deux mots de plus de son cartel se révèlent. La piste vise l'ingrédient manquant d'une recette faisable ; sa précision (1 thème, 2 salle, 3 les deux) suit le nombre d'indices reçus par ce fantôme.

### Cartel d'un fantôme
Découpé sur les espaces. Visibles d'office : les mots de 3 caractères ou moins. Les autres se révèlent deux par lien raté, dans un ordre tiré avec une graine dérivée du fantôme. Titre toujours masqué, année visible. Un souvenir retrouvé est entièrement visible.

### Naissance d'une salle
Quand un souvenir S est retrouvé, P désigne la salle où se trouvait son fantôme (le hall s'il n'était dans aucune salle), quel que soit l'endroit où se tient le joueur. Une salle numérotée dans l'ordre d'ouverture (« Salle 1 », « Salle 2 »…, « ouverte par » S) s'emboîte sur P ; si P n'a plus de place, sur la salle la plus proche de P dans le graphe des portes qui en a. S reste exposé là où son fantôme se trouvait. Son contenu :
- S, s'il n'était dans aucune salle ;
- jusqu'à 2 nouveaux fantômes choisis parmi les souvenirs pas encore placés ;
- jusqu'à 2 réussites pas encore placées, d'abord celles qui manquent aux recettes des nouveaux fantômes.

**Invariant à garantir** (tests par simulation de parties entières, sur au moins 200 graines) : tant que tous les souvenirs ne sont pas retrouvés, au moins un fantôme présent a une recette dont les deux ingrédients sont soit des réussites placées dans une salle, soit des souvenirs retrouvés. Une partie ne se bloque jamais.

### Plan
Grille de cellules de `TAILLE_CELLULE` mètres. Des types de salles (au moins : hall, petite salle carrée 1×1 ou 2×1, grand hall 2×2 ou 3×2, rotonde 2×2, couloir 1×2 ou 1×3) déclarent leur emprise, leurs portes possibles et au moins 5 emplacements de socles. Une salle s'emboîte en alignant une de ses portes sur une porte libre de la salle parente, avec rotation, sans jamais chevaucher une autre salle. Points de vue de chaque salle : un au centre, un devant chaque socle (1,8 m devant, à hauteur des yeux, regard sur l'œuvre), un sur le seuil de chaque porte. Le même historique et la même graine redonnent le même plan, au mètre près.

### Inauguration et invitation
Possible dès `SOUVENIRS_POUR_INAUGURER` souvenirs retrouvés. Invitation : `invitation=` suivi du JSON `{ v: 1, g: graine, r: [[souvenir, depuis], …], n: nom }` encodé en base64url. Une invitation illisible, d'une autre version ou citant une œuvre inconnue donne `null`. En visite, toutes les réussites placées sont trouvées, les fantômes restants restent des fantômes. Plaque : quelques phrases tirées de modèles (nom, nombre de souvenirs retrouvés, premier et dernier souvenir, nombre de salles).

## Scène 3D (`src/scene`)

- **Direction artistique** : musée de nuit. Murs et sol sombres teintés de bleu (`palette.ts`), cônes de lumière chaude sur les œuvres trouvées, cyan pour les souvenirs, brouillard léger. Pas de plafond visible : un noir étoilé discret.
- **États visuels** : `trouvee` = œuvre éclairée par son cône ; `ombre` = silhouette sombre, sans cône ; `fantome` = fil de fer bleu pâle translucide qui grésille. Le socle et un petit cartel 3D sont toujours visibles.
- **Animations** : matérialisation (balayage + étincelles, environ 1,5 s), allumage (environ 0,8 s), naissance de salle (le mur s'ouvre, la salle apparaît en fondu), fil de lumière (environ 1,2 s), signalement d'un fantôme (environ 3 s). Mouvement réduit : fondus courts, aucune caméra animée.
- **Déplacement à la première personne** : toucher une œuvre amène devant elle ; toucher une porte fait passer dans la salle voisine ; toucher le sol amène au point de vue le plus proche du point touché. Glisser pour regarder autour (lacet libre, tangage ±30°). Transitions de caméra d'environ 0,8 s, sinon coupe en fondu.
- **Approche** : arriver devant une réussite dans l'ombre (toucher de l'œuvre, de son anneau, ou déplacement vers son point de vue) la signale (`surApproche`) ; entrer dans une salle ne découvre rien.
- **Sélection fiable au doigt** : une zone de sélection invisible et généreuse par socle.
- **Performance** : seules la salle courante et ses voisines sont rendues. Mobile : densité de pixels ≤ 1,5, pas d'ombres portées, pas de post-traitement, au plus 2 lumières réelles. Desktop : densité ≤ 2, halo lumineux facultatif. Objectif : 60 i/s sur desktop, 30 i/s au moins sur un téléphone moyen. Gérer la perte de contexte WebGL et le changement d'orientation.

## Interface 2D (`src/ui`)

- **Mobile d'abord**, portrait 360 px minimum, paysage supporté, zones de sécurité (`env(safe-area-inset-*)`), aucun survol nécessaire, cibles ≥ 44 px, texte courant ≥ 16 px.
- **Éléments** : en haut à gauche, l'objectif (« 3 / 4 souvenirs », puis le nom du musée, qui ouvre sa page), le temps de visite et les messages « que faire » (indices, aide, tutoriel ; sous le plan sur téléphone en portrait). En haut à droite : plan en direct (mini-carte, agrandi au toucher, points d'œuvre cliquables) et carnet (grand panneau rangé par salle : souvenirs flous, œuvres trouvées, œuvres dans l'ombre). En bas à droite : son, plein écran (masqué s'il n'est pas disponible) et menu « ⋯ » (« Comment jouer », « Revoir l'intro et le tutoriel », « À propos », « Recommencer »). En bas au centre : l'œuvre retenue.
- **Fiche** : emoji, titre, année, texte ; pour une réussite, ses thèmes et un lien « Source » ; pour un souvenir trouvé, son récit ; pour un souvenir flou, titre et mots masqués, thèmes visibles. Le mot « cartel » n'est jamais montré : il désigne la plaque du socle en 3D.
- **Typographie** : Fraunces (titres) et Atkinson Hyperlegible (texte), auto-hébergées via `@fontsource`. Couleurs : variables CSS tirées de `palette.ts`.
- **Accessibilité** : tout se joue au clavier et au lecteur d'écran via le carnet et le plan ; focus visible et piégé dans les fenêtres, Échap ferme ; annonces dans une région `aria-live` ; contraste AA ; `prefers-reduced-motion` respecté.

## Sculptures (`src/sculptures`)

Une fabrique par œuvre dans `src/sculptures/oeuvres/<id>.ts` (export par défaut, type `FabriqueSculpture`), plus une fabrique générique pour les œuvres qui n'en ont pas encore : une forme abstraite tirée d'une famille, la couleur de sa nature, l'emoji en hologramme. Les sculptures sont reconnaissables, stylisées low-poly, cohérentes entre elles (`palette.ts`). Budget et encombrement : voir `FabriqueSculpture`.

## Exigences transverses

- Aucune requête réseau à l'exécution : polices, données et code sont dans le bundle.
- Français partout, apostrophe typographique ’.
- Hors périmètre de cette version : créations libres du joueur, caméra libre ZQSD, vraie fin révélant 2026 → 2046, galerie publique.
