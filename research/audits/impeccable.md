# Audit de design « impeccable » : cohérence et unslop

Audit en lecture seule, 3 décembre 2026, méthode `impeccable audit`. Base : l’arbre de travail au moment de l’audit, **pendant** la restructuration V3 de `src/ui` (le fichier `ui.css` passait de 2 267 à 2 550 lignes pendant la lecture). Les numéros de ligne dérivent : chercher d’abord par le sélecteur ou le texte cité.

Captures regardées : `captures/audit-imp-{base,carnet,cartel-fantome,cartel-reussite,retrouve,indice,plan}-{mobile,desktop}.png` (démo à jour), `captures/v2/*.png` et `captures/ui/*.png` (jeu réel, avant V3). La capture du jeu réel (`captures/audit-impeccable-*.png`) montre seulement l’écran d’erreur : `ui.surAllerOeuvre is not a function` au démarrage, car `main.ts` et `ui` sont en cours de modification.

Détecteur impeccable (`detect` sur `ui.css` et `index.ts`) : 1 motif signalé, « side-tab accent border » (point 4), qui recouvre en fait 5 composants.

| # | Dimension | Note | Constat principal |
|---|---|---|---|
| 1 | Accessibilité | 3 | Bonne base (focus, aria-live, 44 px, mouvement réduit) ; masques ▒ illisibles, glyphes manquants |
| 2 | Performance | 3 | Rien de bloquant ; flous animés (`filter: blur`) dans l’intro |
| 3 | Thème (tokens) | 2 | Palette bien câblée, mais 7 rayons, 9 ombres, 15 tailles de texte, 2 couleurs en dur |
| 4 | Responsive | 3 | Mobile d’abord tenu ; le plan sur téléphone est mal cadré et recouvert |
| 5 | Intégrité | 2 | Calques V2/V3 empilés en fin de fichier, ~25 sélecteurs morts, tics « IA » répétés |
| | **Total** | **13/20** | **Acceptable : un vrai travail de cohérence reste à faire** |

---

## Les 30 points, du plus visible pour un juré au moins visible

### 1. Plan sur téléphone : recouvert par les options et perdu dans un cadre vide
`ui.css` `.ui-options` (~l. 2277 et ~2550), `.ui-panneau, .ui-feuille.ui-feuille-carnet` (~l. 2357), `.ui-panneau-carte` (~l. 1561). Capture `audit-imp-plan-mobile.png` : les trois boutons son, plein écran et menu passent **par-dessus** la légende du panneau (« Fantôme » est coupé). La coin de la mini-carte dépasse derrière le panneau en haut à droite. Le plan occupe environ 30 % d’un cadre de 880 px de haut.
**Correction** : masquer les options quand un panneau est ouvert, `.ui:has(.ui-panneau[data-ouvert='oui'], .ui-feuille-carnet[data-ouverte='oui']) .ui-options { visibility: hidden; }`, ou mettre `.ui-panneau` à `z-index: 6`. Sur téléphone, cadrer le plan sur son contenu : `.ui-panneau { bottom: auto; max-height: calc(100dvh - var(--haut) - var(--bas) - 16px); }` et `.ui-panneau-carte { flex: none; aspect-ratio: 1; max-height: 62dvh; }`. Ajouter à la légende (`index.ts`, `legende`) l’entrée qui manque pour le point rose qui pulse : `el('span', { class: 'ui-legende ui-legende-indice' }, 'Indice')` avec `.ui-legende-indice::before { background: var(--indice); }`.

### 2. Les mots effacés s’affichent comme des glyphes manquants
`ui.css` `.ui-masque` (~l. 549). Le ▒ exigé par SPEC n’existe ni dans Fraunces ni dans Atkinson : le système le remplace par des carrés pointillés espacés qui ressemblent à une police cassée (`audit-imp-cartel-fantome-mobile.png`, titre et texte du cartel).
**Correction** : garder les ▒ dans le DOM, mais les fondre en une bande d’encre effacée continue :
```css
.ui-masque {
  color: var(--fantome);
  opacity: 0.5;
  font-family: ui-monospace, 'SF Mono', Menlo, monospace; /* une seule police de repli, partout la même */
  letter-spacing: -0.12em;
}
```

### 3. Le reset de marges écrase les espacements des paragraphes
`ui.css` l. 46 : `.ui :is(h2, h3, p, figure, blockquote, ul, ol) { margin: 0; }` a une spécificité de 0-1-1, qui l’emporte sur toutes les règles à une seule classe posées sur ces balises. Résultat visible : le texte du cartel est collé sous le bloc « Ce souvenir évoque » (`.ui-cartel-evoque { margin: -2px 0 14px }` est ignoré), les étiquettes sont collées au texte (`.ui-etiquettes { margin-top: 14px }`), comme le lien Source (`.ui-sources`), le récit (`.ui-souvenir-recit`), `.ui-carnet-salle-titre` et `.ui-copie-etat`.
**Correction** : `.ui :where(h2, h3, p, figure, blockquote, ul, ol) { margin: 0; }`. Revoir ensuite la capture du cartel : les espacements prévus reviennent d’eux-mêmes.

### 4. Barres latérales colorées sur cinq composants (motif « side-tab », signalé par le détecteur)
`.ui-retenue` (~l. 333 : `border-left-width: 3px`), `.ui-cartel-evoque` (~l. 561), `.ui-carnet-item` et `.est-retenue` (~l. 694 et 722), `.ui-toast` (~l. 820 : `border-left: 3px`), `.ui-cartel-recit` (~l. 1729). C’est la marque la plus reconnaissable d’une interface générée.
**Correction**, un traitement par rôle :
- `.ui-toast` : `border: 1px solid color-mix(in srgb, var(--accent) 40%, transparent); border-left-width: 1px;` ; la couleur reste portée par le surtitre.
- `.ui-retenue` : supprimer `border-left-width: 3px` ; la bordure de 1 px à 55 % d’accent suffit.
- `.ui-carnet-item.est-retenue` : `border-left-color: transparent; box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 60%, transparent);` et garder le fond teinté.
- `.ui-cartel-evoque` : `border-left: 0; padding: 8px 0;` sans fond, les étiquettes en gras couleur fantôme suffisent.
- Récit (`.ui-cartel-recit`, `.ui-souvenir-recit`) : retirer la barre et ouvrir la citation par un guillemet « en Fraunces couleur souvenir, comme dans un cartel de musée.

### 5. Petites capitales espacées sur presque tous les blocs
`.ui-surtitre` (l. 70 : 13 px, 700, `letter-spacing: 0.14em`, majuscules), `.ui-minicarte-etiquette` « PLAN » (~l. 1479), `.ui-carnet-marque` « RETENUE » (~l. 764), `.ui-carnet-ici` « VOUS ÊTES ICI » (~l. 1663), `.ui-feuille-surtitre` « SOUVENIR RETROUVÉ » (~l. 2468, en `0.24em` avec halo), `.ui-cartel-nature`, `.ui-apropos-sous-titre`. Il y a quatre interlettrages différents (0.1, 0.12, 0.14, 0.24 em). Sur l’écran « souvenir retrouvé », deux surtitres en capitales s’empilent : « SOUVENIR RETROUVÉ » puis « SOUVENIR ».
**Correction** : ne garder les capitales que pour la nature de l’œuvre dans le cartel (Réussite, Souvenir, Fantôme), qui est la convention d’un cartel de musée. Partout ailleurs, `.ui-surtitre { font: italic 500 15px/1.2 var(--police-titre); letter-spacing: 0; text-transform: none; }`. Supprimer la pastille « Retenue » (`index.ts` ~l. 769) : l’état est déjà donné par le fond teinté et `aria-current`. Remplacer le badge « Vous êtes ici » par le même italique en `var(--souvenir)`, sans bordure. Retirer « PLAN » de la mini-carte : `aria-label` et l’infobulle suffisent. Dans `afficherSouvenirRetrouve` (`index.ts` ~l. 856), remplacer la ligne de nature « Souvenir » par l’année seule.

### 6. Quatre couleurs de bouton plein, sans règle
`.ui-bouton-plein` blanc (l. 133), `.ui-bouton-or` (l. 139), `.ui-bouton-indice` rose (l. 145), `.ui-bouton-danger` orange (l. 151). Inaugurer est doré, mais Continuer, Compris, Copier et même Fermer (dans « Comment jouer ») sont blancs. Le blanc plein est le bouton par défaut d’un kit d’interface, pas celui d’un musée de nuit.
**Correction** : l’or est le seul bouton principal, pour avancer : Inaugurer, valider le nom, Copier, Continuer, Compris. Le rose est réservé à Relier, puisque `indice` porte aussi le fil de lumière du lien. Fermer et Annuler passent en `.ui-bouton` contour. Supprimer `.ui-bouton-plein`. Fichiers : `index.ts`, chercher `ui-bouton-plein` (5 occurrences).

### 7. Halos néon sur des éléments qui n’en ont pas besoin
Jauge (`.ui-jauge-remplie`, l. 228 : `box-shadow: 0 0 8px`), œuvre retenue (l. 342), date de l’intro (~l. 1032 et 1044), anneau du tutoriel (~l. 1840), surtitre du souvenir retrouvé (~l. 2475), feuille `[data-nature='retrouve']` (~l. 2478 : second `box-shadow` cyan). Quand la lueur est partout, elle ne signale plus rien.
**Correction** : supprimer ces 7 déclarations. Garder une seule lueur, celle qui a un sens : la matérialisation du titre (`@keyframes ui-balayage`), qui reprend la sculpture qui apparaît.

### 8. Intro : glitch RVB et flash blanc
`.ui-intro.glitch` (~l. 1038), `@keyframes ui-glitch` (~l. 2034 : décalage rose et cyan, `skewX`, `clip-path`), `.ui-intro-flash` (~l. 1056), `index.ts` ~l. 623-636 (`add('glitch')`, `add('flash', 'arrivee')`). C’est le cliché du voyage dans le temps « cyberpunk ». Le compte à rebours 2046 → 2026 suffit et il est propre au sujet.
**Correction** : supprimer le glitch et le flash. Garder le défilement des années en `tabular-nums` et le virage de couleur cyan → or déjà prévu (`transition: color 600ms`) : le passage du futur (souvenir) au présent (réussite) se lit dans la palette elle-même.

### 9. Le geste du lien porte cinq noms
`index.ts` : surtitre de l’œuvre retenue « À relier avec… » (~l. 229), bouton « Relier… » et « Relier… avec une autre » (~l. 712), pastille « Retenue » (~l. 769), aide du carnet (~l. 799) ; `main.ts` : `AIDE_PREMIER_LIEN` (l. 11), tutoriel (~l. 336 et 347). Le glossaire dit « Œuvre retenue ». Les points de suspension dans « « Relier… », » alourdissent chaque phrase d’aide.
**Correction** :
- Surtitre de l’œuvre retenue : « Œuvre retenue ».
- Bouton sans œuvre retenue : « Relier ».
- Bouton quand une autre œuvre est déjà retenue : « Retenir celle-ci à la place ».
- Bouton qui fait le lien : garder « Relier à « Titre » » (au lieu de « avec »).
- Textes d’aide : « Touchez une œuvre puis « Relier », puis une autre œuvre : si elles vont ensemble, un souvenir revient. »

### 10. Indice : mot hors glossaire et titre mis en minuscule
`index.ts` `textePiste` (~l. 52-63). « une œuvre encore éteinte de la salle 1 » : le glossaire nomme cet état « dans l’ombre ». `minusculeInitiale` transforme « Le smartphone tactile » en « le smartphone tactile », si bien que le titre d’œuvre ne se distingue plus du texte (`audit-imp-indice-mobile.png`).
**Correction** : `'encore dans l’ombre '` au lieu de `'encore éteinte '`, et `Gardez « ${piste.garder.titre} » : …` en supprimant `minusculeInitiale`. Résultat : « Gardez « Le smartphone tactile » : une œuvre encore dans l’ombre de la salle 1, qui parle d’énergie. »

### 11. Années et compteurs dans la police de texte, avec un zéro barré
`.ui-carnet-annee` (~l. 746), `.ui-pastille` (l. 324), `.ui-temps` (~l. 1299), `.ui-compte` (l. 202). Le zéro barré d’Atkinson donne « 2007 » et « 7 min 12 s » un air de code, alors que le cartel et l’écran « souvenir retrouvé » montrent l’année en Fraunces.
**Correction** : `font-family: var(--police-titre); font-variant-numeric: lining-nums tabular-nums;` sur ces quatre sélecteurs. Règle : un chiffre exposé (année, compte, durée) est en Fraunces.

### 12. Poignée de feuille sans geste
`.ui-feuille::before` (~l. 420). La barrette grise en haut du cartel promet un glissement vers le bas qui n’existe pas (aucun gestionnaire `pointermove` dans `ui`). C’est un morceau de modèle de bottom sheet.
**Correction** : supprimer la règle, puis passer `.ui-feuille-tete { padding-top: 16px; }`. Si le geste est voulu, l’ajouter (skill `gesture-ui`) avant de remettre la poignée.

### 13. Plaque d’inauguration : formules creuses
`src/core/plaque.ts` l. 56 et 61 (« arraché(s) à l’oubli », « souvenir(s) de l’avenir », proche du « souvenir du futur » que le glossaire écarte), l. 81 (« Bonne visite, et que ces souvenirs inspirent vos propres réussites. »).
**Correction** : supprimer les variantes l. 56 et l. 61 (il reste « On y a retrouvé… venus de 2046 ») et la clôture l. 81. Clôture de remplacement : « Chaque œuvre ici en appelle une autre : à vous de les relier. » Mettre à jour `core.test.ts` si un test fixe ces phrases.

### 14. « Bravo ! » à la fin du tutoriel
`main.ts` ~l. 330. Un ton de jeu mobile générique, alors que le reste du jeu est sobre.
**Correction** : « Votre premier souvenir est revenu, et une salle avec lui. Les étiquettes des fantômes disent quoi relier ; le plan vous mène partout. »

### 15. « Créer mon propre musée »
`index.ts` ~l. 136. C’est le seul libellé à la première personne dans une interface qui vouvoie, le glossaire dit « bâtir », et le bouton passe sur deux lignes à 360 px (`captures/v2/08-visite.png`).
**Correction** : « Bâtir votre musée ».

### 16. Une seule espace insécable là où le français en veut deux
`index.ts` `fr()` (~l. 24-26) et le séparateur du texte du cartel (~l. 659) utilisent U+00A0 partout. La typographie française demande une espace fine insécable U+202F avant `; ? !`, après « et avant », et une espace mot insécable U+00A0 avant `:`. `plaque.ts` l. 4 (`NBSP`) sert aussi avant `;` (l. 66).
**Correction** :
```ts
function fr(texte: string): string {
  return texte
    .replace(/ ([;?!»])/g, ' $1')
    .replace(/ :/g, ' :')
    .replace(/« /g, '« ');
}
```
Même règle dans le séparateur du cartel et dans `plaque.ts`, avec une constante `FINE = ' '`.

### 17. Textes affichés qui ne passent pas par `fr()`
`index.ts` : aide du carnet (~l. 799, « « Relier… » ; » peut se couper avant le point-virgule), suite de l’intro (~l. 599), `duree()` (~l. 66, « 7 min 12 s » avec des espaces sécables, donc « 7 » peut finir seul en bout de ligne), compteur du nom (`0 / 40`). `duree()` est aussi un second formateur, différent de `formaterDuree` dans `core/plaque.ts` (zéro initial dans l’un, pas dans l’autre).
**Correction** : envelopper ces textes dans `fr()`. Remplacer `duree()` par `formaterDuree` importé de `core` (permis : `ui` n’a pour interdits que `scene` et three).

### 18. Les titres d’œuvres sont cités de quatre façons
Entre guillemets (« Relier à « X » », `Lâcher « X »`), en gras (toast « découverte », toast « salle » ~l. 824-843), sans rien (« ouverte par X » ~l. 783, `main.ts` ~l. 188 « déjà retrouvé : X »), et en minuscule (point 10).
**Correction**, une règle : un titre d’œuvre cité dans une phrase est entre « » ; seul le nom de salle peut être en gras. À changer : `ouverte par « ${titre} »` (carnet et toast salle), `` `« ${annonce.oeuvre.titre} » rejoint votre carnet.` ``, et `main.ts` `` `… déjà retrouvé : « ${titre} ».` ``. Vérifier ce que renvoie `titreCourt` dans `main.ts`.

### 19. Carnet vide : « Rien à voir ici pour l’instant. »
`index.ts` ~l. 796. Cela sonne comme un message d’état vide générique, et un peu désinvolte pour un musée.
**Correction** : « Aucune œuvre exposée ici pour l’instant. »

### 20. Confirmation : phrase toute faite
`index.ts` ~l. 219 : « Cette action ne peut pas être annulée. »
**Correction** : « Votre musée sera effacé de ce navigateur, sans retour possible. »

### 21. Intro : infinitif et abréviation
`index.ts` ~l. 599 « Toucher pour continuer » (infinitif, alors que partout ailleurs on lit « Touchez ») et ~l. 565 « Passer l’intro ».
**Correction** : `` `${etape + 1} / ${n} · Touchez pour continuer` `` et « Passer ».

### 22. Surtitres des annonces « Info » et « Aide »
`index.ts` ~l. 848. « Info » ne dit rien. Le glossaire liste maintenant « aide » parmi les mots à éviter pour l’indice, ce qui crée une confusion avec le surtitre « Aide ».
**Correction** : pas de surtitre pour une note passagère (le texte suffit). Pour l’aide persistante, « Premier lien ».

### 23. Orange `--alerte` hors palette, et avec deux sens
`ui.css` l. 10 `--alerte: #ff8a5c` n’est pas dans `PALETTE` (seulement dans `NUANCIER_SCULPTURES`). Il servait au « Vous brûlez » et sert encore au bouton destructif « Recommencer ».
**Correction** : ajouter `alerte: '#ff8a5c'` à `PALETTE` dans `palette.ts` et supprimer la ligne 10. Bouton destructif en contour : `.ui-bouton-danger { background: transparent; border-color: var(--alerte); color: var(--alerte); }`.

### 24. Sept rayons d’angle pour un seul langage
2 px (pastille, étiquette, toast, élément de menu, marque), 3 px (bouton, champ, onglet, infobulle), 4 px (menu, mini-carte, bulle du tutoriel, progression), 6 px (fenêtre, panneau), 10 px (haut de feuille), 11 px (interrupteur), 50 %.
**Correction** : `--rayon: 3px` (tout contrôle, toute étiquette, toute annonce, tout menu, la mini-carte, la bulle, la progression), `--rayon-grand: 6px` (fenêtres, panneaux, feuilles, y compris `.ui-feuille { border-radius: 6px 6px 0 0; }`), et `999px` pour l’interrupteur.

### 25. Neuf ombres portées différentes
`0 8px 24px /.4`, `0 10px 28px /.4`, `0 12px 32px /.45`, `0 14px 36px /.5`, `0 20px 48px /.5`, `0 20px 48px /.55`, `0 24px 64px /.6`, `0 -16px 40px /.5`.
**Correction** : `--ombre: 0 10px 28px rgb(0 0 0 / 0.45);` pour ce qui flotte (menu, annonce, bulle, mini-carte) et `--ombre-grande: 0 20px 48px rgb(0 0 0 / 0.55);` pour les fenêtres, panneaux et feuilles (en `0 -20px 48px` pour la feuille du bas).

### 26. Quinze tailles de texte
12, 13, 14, 15, 16, 17, 18, 19, 20, 22, 26, 28, 32 px, plus des `clamp`. SPEC demande un texte courant d’au moins 16 px ; `.ui-carnet-vide` (15) et `.ui-panneau-aide` (15) sont du texte courant.
**Correction**, échelle : `--t-note: 13px` (surtitre de nature, numéros), `--t-meta: 15px` (étiquettes, années, légende), `--t-texte: 16px`, `--t-lecture: 18px` (cartel, récit ; 17 → 18 et 19 → 18), `--t-titre-2: 22px` (salle du carnet, panneaux ; 19 et 20 → 22), `--t-titre: 26px`. 12 → 13, 14 → 15, `.ui-carnet-vide` et `.ui-panneau-aide` → 16.

### 27. États de survol et d’appui inégaux
`.ui-menu-item:hover` (l. 291) n’est pas sous `@media (hover: hover)`, donc le survol reste collé au toucher. `.ui-minicarte`, `.ui-carnet-salle`, `.ui-toast-action` et `.ui-retenue-corps` n’ont ni survol ni état appuyé. Les boutons pleins s’éclaircissent (`filter: brightness(1.08)`), les boutons contour changent de bordure.
**Correction** : déplacer l. 291 sous `@media (hover: hover)`, en gardant `:focus-visible` hors de la media query. Donner à toute surface touchable le même couple : survol `background: color-mix(in srgb, var(--texteDoux) 10%, transparent)` et appui `scale: 0.98`.

### 28. Couleurs en dur, faute de variables au bon niveau
`ui.css` l. 57 `canvas:focus-visible { outline: 3px solid #7ee8ff }` et ~l. 1103 `.ui-fenetre::backdrop { background: rgb(3 5 14 / 0.72) }`. La cause : `index.ts` (~l. 103) pose les variables de palette sur `.ui`, que ni le canvas ni le backdrop ne voient partout.
**Correction** : poser les variables sur `document.documentElement` au lieu de `racine`. Ensuite, `outline: 3px solid var(--souvenir)` et `background: color-mix(in srgb, var(--nuit) 75%, transparent)`.

### 29. Décors gratuits
Halo radial derrière l’emoji du cartel (`.ui-cartel-emoji`, ~l. 512), dégradé radial sous le plan (`.ui-panneau-carte`, ~l. 1566), numéros de « Comment jouer » dans des carrés dorés (`.ui-aide-liste li::before`, ~l. 1247, la liste d’étapes 1-2-3-4 d’un modèle de page d’accueil).
**Correction** : `.ui-cartel-emoji { background: none; }`, `.ui-panneau-carte { background: var(--nuit); }`, et pour l’aide, le chiffre en Fraunces doré sans cadre (`border: 0; font-size: 22px;`). La plaque d’inauguration (double cadre doré) reste : c’est un objet du musée.

### 30. CSS empilée par couches et vocabulaire du code
La V2 puis la V3 sont ajoutées en fin de `ui.css` et redéfinissent les règles du haut (`.ui-annonces` 4 fois, `.ui-toast` 3 fois, `.ui-options` 2 fois, `.ui-tuto` 2 fois, `.ui-barre`, `.ui-compte`). Sélecteurs morts, plus utilisés par le code : `ui-moment*` (12 sélecteurs, ~140 lignes), `ui-onglet`, `ui-panneau-carnet`, `ui-bas`, `ui-bas-rangee`, `ui-barre-actions`, `ui-espace`, `ui-toast-brule`, `ui-tuto-fleche`, `ui-cartel-aide`, `ui-carnet-groupe`, `ui-carnet-titre`, `ui-carnet-nombre`, `ui-carnet-souvenir`, `ui-carnet-fantome` (doublon de `ui-carnet-item-fantome`). Le code nomme aussi « carte » et « minicarte » (`.ui-carte-*`, `.ui-minicarte`, `creerCarte`) ce que le glossaire appelle le Plan (« _Avoid_: carte, mini-carte »).
**Correction** : à la fin de la restructuration, fondre chaque couche V2/V3 dans la règle d’origine, supprimer les sélecteurs morts, et renommer en `.ui-plan-*`, `.ui-miniplan`, `creerPlan`. Les tokens des points 24 à 26 se posent en tête de `.ui`, à côté de `--panneau`.

---

## Identité visuelle

- **Ce qui la rend propre au sujet** : la palette sémantique (or = réussite passée, cyan = souvenir futur, bleu pâle pointillé = fantôme, rose = indice et fil), Fraunces italique pour les noms et les récits comme sur un vrai cartel, la plaque gravée, le compte à rebours 2046 → 2026 qui vire du cyan à l’or.
- **Ce qui la dilue** : le vocabulaire d’un kit d’interface générique posé par-dessus, c’est-à-dire les capitales espacées sur chaque bloc, les barres latérales colorées, les halos néon, le glitch RVB, le bouton blanc plein et la poignée de bottom sheet. S’y ajoutent les emoji système comme seule image des œuvres dans l’interface 2D, alors que la scène les sculpte.
- **La direction** : moins d’effets, plus de musée. La couleur sert à dire la nature d’une œuvre, Fraunces porte tout ce qui est exposé (titres, années, chiffres), et la seule lumière qui bouge est celle d’un souvenir qui revient.
