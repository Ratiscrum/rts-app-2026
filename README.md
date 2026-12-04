# Ratiscope

Par l’équipe Ratiscrum.

Projet de La Nuit de l’Info 2026, sujet « le musée des réussites de l’Humanité » (`La Nuit de l’Info 2026 - Sujet.pdf`).

Un jeu de musée en 3D, à la première personne. Cette nuit, vous avez voyagé jusqu’en 2046. De retour en 2026, vos souvenirs de ce futur sont flous. Vous bâtissez un musée pour les montrer aux Nuitudiants, les étudiants qui passent cette nuit à coder. Pour vous rappeler un souvenir du futur (une avancée imaginée entre 2027 et 2046), vous reliez deux réussites d’aujourd’hui, bien réelles (des faits survenus entre 2006 et 2026), qui vont ensemble. Le souvenir revient et une salle s’ouvre : votre musée prend la forme de votre parcours. Ouvrez-le, puis envoyez une invitation pour que d’autres le visitent.

## Jouer

- Touchez une œuvre : sa fiche s’ouvre, avec son texte et ses thèmes. Les souvenirs flous montrent ainsi quels thèmes chercher.
- Dans la fiche, touchez « Relier » : vous gardez l’œuvre en main. Touchez une autre œuvre, puis « Relier à… » dans sa fiche. Si les deux vont ensemble, le souvenir revient ; sinon, un indice désigne un souvenir flou et la piste d’une œuvre qui lui manque.
- Le carnet liste, salle par salle, les œuvres trouvées et les souvenirs flous ; il permet de tout faire sans viser en 3D.
- Au 4ᵉ souvenir retrouvé, l’inauguration se propose d’elle-même : vous nommez votre musée et obtenez sa page, avec l’invitation à partager. La visite continue ensuite.
- Tout se joue au doigt, à la souris ou au clavier ; la partie est sauvegardée dans le navigateur.

## Le contenu

- 33 réussites réelles, chacune sourcée et vérifiée : `research/verification-faits.md`.
- 46 souvenirs de 2027 à 2046, une fiction optimiste décrite dans `docs/monde-2046.md`.
- 79 sculptures en code three.js, une par œuvre.

## Développer

```sh
pnpm install
pnpm dev                       # site sur le réseau local, pour tester sur un téléphone
pnpm check                     # types et tests
pnpm build                     # site statique dans dist/
node scripts/parcours.mjs      # joue une partie complète dans Chromium et la capture
```

Le site est entièrement statique, sans serveur ni IA à l’exécution : le dossier `dist/` se dépose tel quel. Architecture et conventions : `CLAUDE.md`. Règles du jeu : `docs/SPEC.md`. Vocabulaire : `GLOSSARY.md`. Décisions : `docs/adr/`.

## Crédits

- Polices : Fraunces et Atkinson Hyperlegible (SIL Open Font License), via Fontsource.
- Moteur 3D : three.js (MIT).
