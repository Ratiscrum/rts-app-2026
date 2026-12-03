# Revue des animations

Revue en lecture seule du 3 décembre 2026, faite sur le code de `main` (contracts.ts et fixtures modifiés localement, sans effet ici). Grilles appliquées : `animation-performance`, `animation-accessibility` et `css-animations`. Contraintes : 16 ms par image sur téléphone (8 ms à 120 Hz), CSS limité à `transform` et `opacity`, aucune allocation par image côté three.js, `prefers-reduced-motion` respecté partout.

Méthode : lecture de `src/ui/ui.css`, `src/ui/index.ts`, `src/ui/plan.ts`, `src/scene/*.ts`, `src/main.ts` et des 79 fabriques `src/sculptures/oeuvres/*.ts`, plus les captures `captures/ui/`. Je n'ai lancé ni capture ni profil : les points de performance 3 et 4 restent à confirmer dans le panneau Performance de DevTools, sur un vrai téléphone de milieu de gamme.

## Vue d'ensemble

| Animation | Utile | Durée et courbe | Interruptible | Performance | Mouvement réduit |
| --- | --- | --- | --- | --- | --- |
| Intro : glitch, compte à rebours, flash | oui (le saut 2046 → 2026) | glitch 380 ms `steps(2)` en boucle, trop nerveux | oui (« Passer », toucher) | `text-shadow` repeint, petit élément | oui (classe `reduit`) |
| Intro : arrivée de la date | oui | 900 ms ease-out | oui | **anime `letter-spacing` (mise en page)** | oui |
| Intro : phrases | oui | 900 ms ease-out, flou 6 px | oui | correct | oui (fondu) |
| Feuilles (carnet, cartel) | oui | 340 ms ease-out, aller comme retour | oui (transition) | `transform` | oui (fondu 160 ms) |
| Panneau du plan (écran large) | oui | 320 ms ease-out | oui | `transform` | **non** |
| Annonces (toasts) | oui | 280 ms en entrée, 200 ms en sortie | **non pendant l'entrée** | correct | partiel |
| Bandeau « œuvre retenue » | oui | 260 ms | sans objet | correct | oui |
| Souvenir retrouvé (moment) | oui | **2,6 s avant « Continuer »** | Échap seulement | **`letter-spacing`**, couleur et `text-shadow` | oui |
| Fenêtres | oui | 260 ms ease-out, `scale(0.98)` | sans objet | correct | oui |
| Jauge | oui | 600 ms ease-out | oui | `scaleX` | oui |
| Plan : point qui clignote, onde | oui | 0,9 s et 1,4 s en boucle | sans objet | SVG repeint, petit | oui (figé) |
| Tutoriel : anneaux, bulle | oui | 1,6 s en boucle ; la bulle suit à chaque image | sans objet | **lectures de mise en page à chaque image** | oui pour les anneaux |
| Interrupteur, boutons au toucher | oui | 150 ms | oui | `translate` et `scale` | oui |
| Matérialisation | oui, le clou du jeu | 1,5 s ease-in-out puis 0,5 s pour le cône | non | **compilation de shaders au 1er usage** | oui (balayage de 0,35 s) |
| Fil de lumière | oui | 0,7 s, puis 0,5 s ou 0,6 s | non | correct | **le scintillement d'échec reste** |
| Naissance de salle | oui | 1,2 s pour la porte, 1,4 s de fondu | non | **compilation et construction au départ** | partiel (le panneau descend encore) |
| Signalement d'un fantôme | oui | 3 s | oui (la matérialisation l'emporte) | dépend de la cadence d'écran | oui |
| Caméra | oui | 0,25 à 0,6 s ease-in-out, courbe par la porte | oui | correct | oui (fondu au noir 0,37 s) |
| Étincelles | oui | vie de 0,6 à 1,2 s | sans objet | aucune allocation | oui |
| Boucles permanentes : fantôme, étoiles, poussière, 79 sculptures, anneaux de la retenue | décor | permanentes | sans objet | correct sauf une sculpture | **non** |

## Problèmes, du plus gênant au moins gênant

### 1. Le mouvement réduit ignore toutes les boucles permanentes de la scène
`src/scene/index.ts:835`, `:867`, `:870` et `:890`.

**Cause.** Le temps du shader (`mats.temps`) avance toujours. Le fil de fer des fantômes garde ses bandes parasites, tirées 11 fois par seconde (`materiaux.ts:41` : `floor(uTemps * 11.0)`), et ses lignes de balayage qui montent. Les étoiles scintillent, la poussière dérive (`materiaux.ts:126-131`). Les 79 sculptures jouent leur boucle `animer` à chaque image. Les anneaux de la retenue tournent toujours, seule leur oscillation verticale est coupée. L'anneau de survol pulse. Ce sont des boucles décoratives toujours à l'écran, le cas exact que la grille demande de figer sur une image choisie.

**Correction.** Garder `temps` pour les tâches et geler le décor :
```ts
// :835
mats.temps.value = mouvementReduit ? 0.37 : temps; // image figée choisie : bandes visibles, sans clignotement
// :867
if (!mouvementReduit) for (const id of visibles) for (const e of salles.get(id)?.expositions ?? []) e.animer?.(temps);
// :868-873 : rotations figées
const tr = mouvementReduit ? 0.6 : temps;
a1!.rotation.set(0.22 * Math.sin(tr * 1.3), tr * 0.9, 0.22 * Math.cos(tr * 1.3));
a2!.rotation.set(-0.3 * Math.cos(tr * 1.1), -tr * 1.2, 0.3 * Math.sin(tr * 1.1));
// :890
if (survolAnneau.visible) survolAnneau.scale.setScalar(mouvementReduit ? 1.12 : 1.12 + 0.05 * Math.sin(temps * 5));
```
`outils.ts:105` appelle déjà `animation(0)` : sans boucle, chaque sculpture reste sur une image propre.

### 2. Le fil raté scintille à 12 Hz, même en mouvement réduit
`src/scene/index.ts:1064`.

**Cause.** `Math.abs(Math.sin(t * 38))` repasse à zéro tous les π/38 ≈ 83 ms, soit 12 éclats par seconde. C'est bien au-dessus du seuil de 3 éclats par seconde (WCAG 2.3.1). L'opacité est calculée avant le `if (mouvementReduit) return`, donc le mode réduit scintille aussi.

**Correction.** Un fondu avec deux creux lents, et un fondu simple en mode réduit :
```ts
const f = (1 - sortie(t)) * (mouvementReduit ? 1 : 0.75 + 0.25 * Math.cos(t * Math.PI * 3));
```

### 3. Saccade au premier lien réussi et à la première salle : shaders compilés au premier usage
`src/scene/index.ts:314-330` (matérialiser) et `:504-529` (fondu).

**Cause.** Dans three 0.187, `numClippingPlanes` et `opaque` (`transparent === false`) entrent dans la clé du programme (`WebGLPrograms.js:272` et `:367`). Les clones de `materialiser()` portent un plan de coupe et ceux de `fondu()` passent `transparent = true` : chaque type de matériau compile une nouvelle variante, d'un seul bloc, à la première image. Sur téléphone, cela coûte plusieurs dizaines à quelques centaines de ms, et cela tombe sur la toute première matérialisation, le moment clé du jeu. De plus, `dt` est plafonné à 0,1 s (`:832`) : l'image suivante saute jusqu'à 100 ms de l'animation. Même effet après `batir()` dans `ajouterSalle`.

**Correction.**
- Préchauffer une fois après `monter()` : pour chaque matériau distinct de la scène, ajouter dans un groupe caché un petit maillage avec un clone `clippingPlanes = [plan]` et un autre `transparent = true`. Appeler ensuite `await renderer.compileAsync(groupe, camera, scene)`, puis retirer le groupe et libérer les clones.
- Ne pas compter la première image d'une tâche, pour que la saccade tombe avant t = 0 :
```ts
interface Tache { t: number; duree: number; maj: ...; fin: () => void; demarree?: boolean }
// :858
t.t += t.demarree ? dt : 0;
t.demarree = true;
```

### 4. Tutoriel : mise en page forcée et allocations à chaque image
`src/main.ts:323-329`, `src/ui/index.ts:907-908` et `src/scene/index.ts:1148-1153`.

**Cause.** `animerTutoriel` tourne à chaque image. À chaque passage :
- `etapeTutoriel()` alloue des objets et des chaînes, et relance l'expression régulière de `titreCourt`.
- `positionEcran` crée un `Box3` et un `Vector3`, parcourt toute la sculpture (`setFromObject`) et appelle `canvas.getBoundingClientRect()`.
- `ui.tutoriel` lit `offsetWidth` et `offsetHeight` avant même de vérifier si la place a changé.

Résultat : un recalcul de style forcé et du travail pour le ramasse-miettes à chaque image, pendant les toutes premières minutes de jeu, sur téléphone.

**Correction.**
- Scène : calculer le haut de la sculpture une fois dans `creerExposition` (`exp.haut`). Réutiliser un `const _ecran = new THREE.Vector3()` de module. Mémoriser le rectangle du canevas dans `redimensionner()`.
- UI : mesurer `bw` et `bh` seulement quand `cle !== tutoCle`, et les garder.
- `main.ts` : recalculer l'étape seulement sur un changement d'état (`rafraichir`) ; la boucle ne fait plus que reprojeter la cible.

### 5. Le panneau du plan glisse encore en mouvement réduit
`src/ui/ui.css:1493-1520`, bloc réduit `:2157`.

**Cause.** Les feuilles ont leur variante en fondu, pas `.ui-panneau`, qui glisse toujours de `translateX(calc(100% + 32px))` sur 320 ms.

**Correction.** À ajouter dans le bloc `@media (prefers-reduced-motion: reduce)` :
```css
.ui-panneau { transform: none; opacity: 0; transition: opacity 160ms ease-out, visibility 0s linear 160ms; }
.ui-panneau[data-ouvert='oui'] { opacity: 1; transition: opacity 160ms ease-out, visibility 0s; }
```

### 6. Souvenir retrouvé : « Continuer » a le focus mais reste invisible pendant 2,6 s
`src/ui/ui.css:999-1001` et `src/ui/index.ts:432`.

**Cause.** Le bouton reçoit le focus tout de suite, mais apparaît en fondu à 2 100 ms. Au clavier, Entrée ferme une fenêtre qu'on ne voit pas encore ; au doigt, la zone répond déjà. Sur l'ensemble de l'enchaînement, on attend environ 3,7 s d'animation 3D puis 2,6 s ici avant de pouvoir agir.

**Correction.** Garder la cascade et ramener le bouton et le texte plus tôt :
```css
.joue .ui-moment-recit     { animation: ui-monte 600ms var(--sortie) 1100ms both; }
.joue .ui-moment-salle     { animation: ui-monte 500ms var(--sortie) 1300ms both; }
.joue .ui-moment-continuer { animation: ui-fondu 300ms ease-out 900ms both; }
```
Le récit reste lisible à son rythme, et le bouton est là en moins d'une seconde et demie.

### 7. `letter-spacing` animé : mise en page à chaque image
`src/ui/ui.css:2044-2050` (`ui-espace-lettres`, surtitre du moment) et `:2136-2142` (`ui-arrivee`, date de 84 px dans l'intro).

**Cause.** `letter-spacing` est une propriété de mise en page : chaque image recalcule la ligne, pendant 900 ms, alors que WebGL rend derrière.

**Correction.** Même impression avec un `transform` :
```css
@keyframes ui-espace-lettres { from { opacity: 0; transform: scaleX(1.4); filter: blur(4px); } }
@keyframes ui-arrivee        { from { opacity: 0.2; transform: scaleX(1.06); filter: blur(6px); } }
```

### 8. Intro : glitch trop rapide et flash blanc plein écran
`src/ui/ui.css:1039` et `:1056-1066`.

**Cause.** Le glitch change d'image toutes les 190 ms, soit environ 5 fois par seconde, avec un décalage chromatique pendant environ 1,9 s. Il est suivi d'un flash `var(--texte)` à 0,9 d'opacité sur tout l'écran, sur un fond nuit. Chaque élément pris seul est tolérable, mais les deux ensemble frôlent le risque photosensible, et c'est la toute première chose que voit le jury. La variante réduite est déjà juste.

**Correction.**
```css
.ui-intro.glitch .ui-intro-date { animation: ui-glitch 700ms steps(2, end) infinite; } /* < 3 changements par seconde */
.ui-intro-flash { background: var(--souvenir); }
@keyframes ui-flash { from { opacity: 0.35; } to { opacity: 0; } }
```

### 9. Étincelles et grésillement dépendent de la cadence de l'écran
`src/scene/index.ts:339-357`, `:979`, `:1037` et `:1101`.

**Cause.** Le nombre de particules est fixé par image, pas par seconde. Sur un téléphone à 120 Hz, la matérialisation émet 2 × 1,5 s × 120 = 360 particules alors que le tampon mobile en compte 280 (`:125`) : l'anneau circulaire écrase des étincelles encore vivantes, qui disparaissent en plein vol. Le grésillement d'un fantôme signalé (`rng() < 0.35` par image) devient deux fois plus frénétique.

**Correction.** Émettre selon un débit :
```ts
let reste = 0; // par animation
// dans maj(t, dt) :
reste += (mobile ? 120 : 240) * dt;
for (; reste >= 1; reste--) { ...emettre... }
```
Pour le grésillement, tirer un saut à pas fixe (environ 20 Hz) à partir de `temps`, et non à chaque image.

### 10. La chaîne d'un lien réussi ne peut pas être accélérée
`src/main.ts:138-171`.

**Cause.** Fil (1,2 s), puis caméra (jusqu'à 0,5 s), puis matérialisation (2 s), puis le moment. Un toucher pendant ce temps affiche seulement « Un instant ». C'est parfait la première fois, mais long à la dixième. Ce point est un compromis, pas un défaut : à trancher avec l'équipe, qui tient à la matérialisation.

**Correction.** Ajouter un facteur `vitesse` dans `image()` (`t.t += dt * vitesse`) que `occupe` + toucher fait passer à 3, puis remettre à 1 en fin de chaîne. La matérialisation garde son dessin, elle passe seulement plus vite.

### 11. Annonces : la sortie est perdue si l'entrée n'est pas finie, et les autres sautent
`src/ui/ui.css:828-837` et `src/ui/index.ts:381-391`.

**Cause.** L'entrée est une animation `@keyframes` (`ui-descend`), qui l'emporte sur la transition de sortie. Une annonce retirée avant 280 ms (une info remplacée par la suivante) ne s'efface donc pas en fondu, elle disparaît d'un coup. Avec `prepend`, les annonces déjà affichées sautent vers le bas sans transition. En mode réduit, `retirerToast` les supprime en 0 ms, sans le fondu que la grille garde.

**Correction.** Passer l'entrée en transition, interruptible :
```css
.ui-toast { transition: opacity 200ms ease-out, transform 280ms var(--sortie); }
@starting-style { .ui-toast { opacity: 0; transform: translateY(-10px); } }
```
Retirer `animation: ui-descend`. Dans `index.ts:390`, remplacer par `mouvementReduit() ? 160 : 220`.

### 12. Le mini-plan se recentre par à-coups
`src/scene/index.ts:891-898` et `src/ui/plan.ts:80-83`.

**Cause.** La position est publiée toutes les 100 ms. Pendant un déplacement de caméra de 0,25 à 0,6 s, la `viewBox` du mini-plan saute 3 à 6 fois au lieu de suivre.

**Correction.** Publier à chaque image tant que `transition` n'est pas nul (`if (transition || temps >= prochainDeplacement)`), et garder le pas de 100 ms le reste du temps. Le SVG est petit, le coût reste négligeable.

### 13. Titre du moment : couleur et `text-shadow` repeints à chaque image
`src/ui/ui.css:2086-2096` (`ui-balayage`).

**Cause.** `clip-path` est bien composé, mais `color` et `text-shadow` sur un titre de 48 px repeignent la zone pendant une seconde.

**Correction.** Garder seulement `clip-path` dans les images clés. Mettre la lueur sur `.ui-moment-titre::after` (même texte, `color: var(--souvenir)`, flou) et animer son seul `opacity`, de 1 à 0.

### 14. Les feuilles se ferment aussi lentement qu'elles s'ouvrent
`src/ui/ui.css:415-417`.

**Cause.** 340 ms avec une courbe de sortie forte dans les deux sens. Fermer est un geste de renvoi : il doit être plus court.

**Correction.**
```css
.ui-feuille { transition: transform 220ms cubic-bezier(0.4, 0, 1, 1), visibility 0s linear 220ms; }
```
L'état `[data-ouverte='oui']` garde 340 ms `var(--sortie)`. Faire de même pour `.ui-panneau` (`:1508`).

### 15. Allocation par image dans une sculpture
`src/sculptures/oeuvres/fleuves-partages.ts:61`.

**Cause.** Deux `Vector3.clone()` par goutte et par image. C'est la seule des 79 fabriques qui en fait.

**Correction.**
```ts
const p = new Vector3(); // hors de animer
// dans la boucle :
if (k < 0.5) p.copy(source).lerp(fourche, k * 2); else p.copy(fourche).lerp(g.bout, (k - 0.5) * 2);
```

### 16. Le réglage de mouvement réduit est lu une seule fois
`src/main.ts:60` et `src/scene/index.ts:79`.

**Cause.** La scène fige l'option à sa création. Si le réglage du système change en cours de partie, la 3D ne suit pas, alors que l'UI, qui appelle `mouvementReduit()` à chaque fois, suit en partie.

**Correction.** Écouter `matchMedia(...).addEventListener('change', ...)`, puis rendre `mouvementReduit` mutable dans la scène (`let`) avec un `scene.definirMouvementReduit(b)`. Si l'équipe juge que c'est trop pour la Nuit, l'écart peut être assumé.

### 17. Naissance de salle en mode réduit : le panneau de porte descend encore
`src/scene/index.ts:975-977`.

**Cause.** Le mouvement est raccourci à 0,35 s, mais un grand pan de mur traverse encore l'écran.

**Correction.** En mode réduit, retirer les panneaux tout de suite (`if (mouvementReduit) for (const m of panneaux) m.visible = false;`) et garder seulement le fondu d'apparition de la salle.

### 18. Lueur de la jauge écrasée par `scaleX`
`src/ui/ui.css:228-231`.

**Cause.** La `box-shadow` de 8 px suit l'échelle : à 1/40 (`scaleX(0.025)`), le halo horizontal tombe à 0,2 px, et la jauge paraît morte en début de partie.

**Correction.** Mettre la lueur sur le parent `.ui-jauge` (`filter: drop-shadow(0 0 4px var(--souvenir))`), qui ne change pas d'échelle, et la retirer de `.ui-jauge-remplie`.

### 19. Code mort lié aux animations, signalé seulement
- `@keyframes ui-moment-sortie` (`ui.css:2037`) n'est jamais utilisé : le moment disparaît d'un coup.
- La classe `.mouvement-reduit`, ajoutée sur la racine (`index.ts:79`), ne cible aucune règle CSS.

À utiliser ou à retirer ; si le moment doit avoir une sortie, `animation: ui-moment-sortie 200ms ease-in forwards` avant `close()` suffit.

## À ne pas toucher : ces animations marchent
- **La matérialisation** (`scene/index.ts:300-364`) : un plan de coupe monte, l'œuvre réelle apparaît dessous, le fil de fer reste dessus, avec l'anneau et la gerbe. La durée (1,5 s en ease-in-out), le sens et la variante réduite (balayage de 0,35 s, sans étincelles) sont justes. Seul le préchauffage des shaders du point 3 la concerne, et il ne change rien à son aspect.
- **Les déplacements de caméra** (`allerA`) : ease-in-out cubique de 0,25 à 0,6 s, courbe Catmull-Rom qui passe par le seuil de la porte, interruptibles là où ils en sont, et fondu au noir en mode réduit. **Le fil de lumière réussi** (tracé en ease-out, puis convergence dorée) a aussi la bonne lecture.
- **Les feuilles, les fenêtres et le bloc réduit de l'UI** : transitions sur `transform` posées sur l'état de base, donc interruptibles, survol réservé à `(hover: hover)`, fondus de 160 ms en mode réduit. Restent aussi tels quels l'intro réduite (sans glitch ni flash), l'onde du plan figée en anneau statique et le pool d'étincelles sans allocation (`etincelles.ts`).
