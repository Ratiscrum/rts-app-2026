# Spécification du jeu

Les mots en gras sont définis dans `GLOSSARY.md`. Les types sont dans `src/contracts.ts`.

## Le jeu en une minute

Nuitudiant·e revenu·e de 2046, le **joueur** arrive dans un musée effacé. Il voit trois **réussites** et un **fantôme**. En **reliant** deux œuvres de son **carnet**, il **retrouve** le fantôme : le souvenir se matérialise et une nouvelle **salle** naît, avec d'autres fantômes et d'autres réussites **dans l'ombre**. Un **lien** sans **recette** rapporte un **indice** qui désigne un fantôme. Dès 5 souvenirs retrouvés, il peut **inaugurer** son musée et le partager par une **invitation**. Le jury doit vivre une boucle complète en 5 minutes, le premier souvenir en moins de 60 secondes.

## Déroulé

1. **Intro** : glitch « 4 décembre 2046 » → « 3 décembre 2026 », puis trois phrases plein écran passables (le monde de 2046 a tenu ; vos souvenirs s'effacent ; bâtissez le musée de ces innovations en reliant ce que vous savez). Mouvement réduit : fondus.
2. **Hall d'entrée et tutoriel** : les 3 réussites du hall sont dans le carnet d'office ; le fantôme du hall se retrouve en reliant deux d'entre elles. À chaque arrivée sur la page qui démarre une nouvelle partie, un tutoriel guide ce premier lien (toucher le fantôme, lire ses étiquettes, relier les deux bonnes œuvres). Il ne se relance pas après « Recommencer » dans le même onglet ni sur une partie reprise, et ne disparaît définitivement que par une action explicite (« Ne plus afficher le tutoriel », interrupteur du menu). Sans tutoriel, une ligne d'aide persistante le remplace.
3. **Lien** : toucher une œuvre trouvée ouvre son cartel avec « Relier », qui en fait l'œuvre retenue (affichée en bas au centre). Ensuite, toucher une autre œuvre trouvée, en 3D ou dans le carnet, fait le lien tout de suite. La caméra ne tourne jamais seule : fermer un cartel ramène au centre de la salle sans changer le regard. Pendant l'animation d'un lien, aucun nouveau lien n'est possible ; la partie est sauvegardée dès que le lien est fait.
4. **Retrouver** : fil de lumière entre les deux œuvres ; la caméra se place face au fantôme (seul mouvement automatique) qui se matérialise ; la feuille du cartel affiche « Souvenir retrouvé » et le récit, la sculpture restant visible au-dessus, jusqu'à « Continuer ». Ensuite seulement : « Une salle est née : Salle 1 · ouverte par … » et la porte s'ouvre.
5. **Indice** : le fil se dissipe, le fantôme désigné (de préférence un fantôme qu'on peut retrouver tout de suite) grésille et clignote sur le plan, et deux mots de son cartel se révèlent. L'annonce donne une piste vers une œuvre qui lui manque, sans la nommer : son thème, puis sa salle, puis les deux (et si elle est encore dans l'ombre) ; « Gardez … » quand l'une des deux œuvres était la bonne. Elle reste jusqu'au lien suivant ; la toucher mène à la salle de la piste.
6. **Visite et découverte** : une réussite dans l'ombre reste éteinte (silhouette, halo qui pulse au sol, cercle vide sur le plan) tant que le joueur ne va pas la voir : toucher l'œuvre ou l'anneau au sol devant elle l'allume, l'ajoute au carnet et ouvre son cartel. Le plan, toujours visible, mène d'un toucher à une salle ou devant une œuvre ; le carnet, rangé par salle, aussi.
7. **Inauguration** : le bouton apparaît à 5 souvenirs retrouvés. Le joueur nomme son musée (40 caractères au plus), voit la plaque d'entrée (avec son temps de visite) et l'invitation (copier, partager), puis peut continuer à jouer. Le temps de visite s'affiche dans la barre haute ; une ambiance sonore et des sons de lien, générés dans le navigateur, se coupent d'un bouton.
8. **Visite d'une invitation** : le musée est reconstruit à l'identique, en lecture seule, sans liens possibles. Bandeau « Vous visitez « nom » » et bouton « Créer mon propre musée ».
9. **Reprise** : la partie est sauvegardée dans le navigateur après chaque changement et reprise au chargement (sauf si l'adresse contient une invitation). Le menu propose « Recommencer », avec confirmation dans l'interface.

## Règles du cœur (`src/core`, `src/plan`)

Tout est déterministe : chaque tirage vient de `src/aleatoire.ts`, avec une graine dérivée de la graine de partie (`deriver(graine, 'salle', n)` par exemple). Jamais `Math.random`.

### Lier(a, b, depuisSalle)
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
Quand un souvenir S est retrouvé depuis la salle P, une salle numérotée dans l'ordre d'ouverture (« Salle 1 », « Salle 2 »…, « ouverte par » S) s'emboîte sur P ; si P n'a plus de place, sur la salle la plus proche de P dans le graphe des portes qui en a. S reste exposé là où son fantôme se trouvait. Son contenu :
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
- **Éléments** : le jeu en haut, les options en bas. En haut à gauche : « 3 / 5 souvenirs pour inaugurer » (puis « 8 souvenirs retrouvés », sans total), temps de visite, bouton « Inaugurer ». En haut à droite : plan en direct (mini-carte, agrandi au toucher, points d'œuvre cliquables) et bouton carnet (grand panneau rangé par salle, qui défile jusqu'à « Vous êtes ici »). En bas à droite : son, plein écran (masqué s'il n'est pas disponible) et menu « ⋯ » (« Comment jouer », « À propos », « Afficher le tutoriel », « Recommencer » ; en visite, sans « Recommencer »). En bas au centre : l'œuvre retenue. Toucher ailleurs referme ce qui est ouvert.
- **Cartel** : emoji, titre, année, texte ; pour une réussite, ses étiquettes et un lien « Source » ; pour un souvenir trouvé, son récit ; pour un fantôme, titre et mots masqués par des ▒ de la longueur du mot, et ses étiquettes visibles.
- **Typographie** : Fraunces (titres) et Atkinson Hyperlegible (texte), auto-hébergées via `@fontsource`. Couleurs : variables CSS tirées de `palette.ts`.
- **Accessibilité** : tout se joue au clavier et au lecteur d'écran via le carnet et le plan ; focus visible et piégé dans les fenêtres, Échap ferme ; annonces dans une région `aria-live` ; contraste AA ; `prefers-reduced-motion` respecté.

## Sculptures (`src/sculptures`)

Une fabrique par œuvre dans `src/sculptures/oeuvres/<id>.ts` (export par défaut, type `FabriqueSculpture`), plus une fabrique générique pour les œuvres qui n'en ont pas encore : une forme abstraite tirée d'une famille, la couleur de sa nature, l'emoji en hologramme. Les sculptures sont reconnaissables, stylisées low-poly, cohérentes entre elles (`palette.ts`). Budget et encombrement : voir `FabriqueSculpture`.

## Exigences transverses

- Aucune requête réseau à l'exécution : polices, données et code sont dans le bundle.
- Français partout, apostrophe typographique ’.
- Hors périmètre de cette version : créations libres du joueur, caméra libre ZQSD, vraie fin révélant 2026 → 2046, galerie publique, son.
