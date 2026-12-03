# Spécification du jeu

Les mots en gras sont définis dans `GLOSSARY.md`. Les types sont dans `src/contracts.ts`.

## Le jeu en une minute

Nuitudiant·e revenu·e de 2046, le **joueur** arrive dans un musée effacé. Il voit trois **réussites** et un **fantôme**. En **reliant** deux œuvres de son **carnet**, il **retrouve** le fantôme : le souvenir se matérialise et une nouvelle **salle** naît, avec d'autres fantômes et d'autres réussites **dans l'ombre**. Un **lien** sans **recette** rapporte un **indice** qui désigne un fantôme. Dès 5 souvenirs retrouvés, il peut **inaugurer** son musée et le partager par une **invitation**. Le jury doit vivre une boucle complète en 5 minutes, le premier souvenir en moins de 60 secondes.

## Déroulé

1. **Intro** : 5 s au plus, sans texte à lire, passable au toucher ou au clavier. Flash et glitch « 4 décembre 2046 » → « 3 décembre 2026 ». Mouvement réduit : simple fondu.
2. **Hall d'entrée** : les 3 réussites du hall sont dans le carnet d'office ; le fantôme du hall se retrouve en reliant deux d'entre elles. Aucun écran d'explication : une seule ligne d'aide discrète, « Touchez une œuvre pour la retenir, puis une autre pour les relier », qui disparaît au premier lien.
3. **Lien** : toucher une œuvre trouvée ouvre son cartel avec « Retenir ». L'œuvre retenue reste affichée en bas de l'écran pendant les déplacements. Toucher une autre œuvre trouvée propose « Relier avec … ». Le carnet permet les mêmes gestes sans viser en 3D ; sa section « À retrouver » liste les fantômes présents (titre masqué, année visible) et ouvre leur cartel. Pendant l'animation d'un lien, « Relier » n'est pas proposé ; la partie est sauvegardée dès que le lien est fait, avant l'animation.
4. **Retrouver** : fil de lumière entre les deux œuvres, le fantôme se matérialise (balayage lumineux de bas en haut), annonce « Souvenir retrouvé », puis la porte de la nouvelle salle s'ouvre (annonce « Une salle est née : … »).
5. **Indice** : le fil se dissipe, le fantôme désigné grésille et brille, un mot de son cartel se révèle, annonce « Ces œuvres évoquent « énergie »… un fantôme grésille dans la salle … ».
6. **Visite** : entrer dans une salle allume ses réussites dans l'ombre, qui rejoignent le carnet (annonce discrète).
7. **Inauguration** : le bouton apparaît à 5 souvenirs retrouvés. Le joueur nomme son musée (40 caractères au plus), voit la plaque d'entrée et l'invitation (copier, partager), puis peut continuer à jouer.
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
   - sinon → `indice`. Le fantôme désigné est, parmi les fantômes présents, celui qui maximise : 10 si `a` ou `b` est un ingrédient d'une de ses recettes, plus le nombre d'étiquettes qu'il partage avec `a ∪ b`. Égalités départagées par un tirage à graine dérivée de la paire (la même paire donne le même indice). Un mot de plus de son cartel est révélé (`mot: null` s'il est déjà entièrement révélé).

### Cartel d'un fantôme
Découpé sur les espaces. Visibles d'office : les mots de 3 caractères ou moins. Les autres se révèlent un par un, dans un ordre tiré avec une graine dérivée du fantôme. Titre masqué, année visible. Un souvenir retrouvé est entièrement visible.

### Naissance d'une salle
Quand un souvenir S est retrouvé depuis la salle P, une salle nommée d'après S (« Salle du traducteur universel ») s'emboîte sur P ; si P n'a plus de place, sur la salle la plus proche de P dans le graphe des portes qui en a. Son contenu :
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
- **Approche** : arriver dans une salle signale chacune de ses réussites dans l'ombre (`surApproche`).
- **Sélection fiable au doigt** : une zone de sélection invisible et généreuse par socle.
- **Performance** : seules la salle courante et ses voisines sont rendues. Mobile : densité de pixels ≤ 1,5, pas d'ombres portées, pas de post-traitement, au plus 2 lumières réelles. Desktop : densité ≤ 2, halo lumineux facultatif. Objectif : 60 i/s sur desktop, 30 i/s au moins sur un téléphone moyen. Gérer la perte de contexte WebGL et le changement d'orientation.

## Interface 2D (`src/ui`)

- **Mobile d'abord**, portrait 360 px minimum, paysage supporté, zones de sécurité (`env(safe-area-inset-*)`), aucun survol nécessaire, cibles ≥ 44 px, texte courant ≥ 16 px.
- **Éléments** : barre haute (progression « Souvenirs 3 / 40 », bouton plan, menu « Comment jouer », « À propos », « Recommencer » ; en visite, sans « Recommencer »), œuvre retenue en bas (avec ✕ pour la lâcher), bouton carnet, feuille du bas pour le cartel et le carnet, annonces en haut, plan en surimpression (salles, salle courante, salles où grésille un fantôme ; toucher une salle pour y aller), fenêtres d'inauguration, d'invitation et de confirmation.
- **Cartel** : emoji, titre, année, texte ; pour une réussite, ses étiquettes et un lien « Source » ; pour un fantôme, titre et mots masqués par des ▒ de la longueur du mot.
- **Typographie** : Fraunces (titres) et Atkinson Hyperlegible (texte), auto-hébergées via `@fontsource`. Couleurs : variables CSS tirées de `palette.ts`.
- **Accessibilité** : tout se joue au clavier et au lecteur d'écran via le carnet et le plan ; focus visible et piégé dans les fenêtres, Échap ferme ; annonces dans une région `aria-live` ; contraste AA ; `prefers-reduced-motion` respecté.

## Sculptures (`src/sculptures`)

Une fabrique par œuvre dans `src/sculptures/oeuvres/<id>.ts` (export par défaut, type `FabriqueSculpture`), plus une fabrique générique pour les œuvres qui n'en ont pas encore : une forme abstraite tirée d'une famille, la couleur de sa nature, l'emoji en hologramme. Les sculptures sont reconnaissables, stylisées low-poly, cohérentes entre elles (`palette.ts`). Budget et encombrement : voir `FabriqueSculpture`.

## Exigences transverses

- Aucune requête réseau à l'exécution : polices, données et code sont dans le bundle.
- Français partout, apostrophe typographique ’.
- Hors périmètre de cette version : créations libres du joueur, caméra libre ZQSD, vraie fin révélant 2026 → 2046, galerie publique, son.
