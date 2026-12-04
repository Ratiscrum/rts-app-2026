# Ratiscope

Jeu web de La Nuit de l'Info 2026 : on visite à la première personne un musée des réussites 2006 → 2046 qu'on rebâtit en reliant des œuvres. Site 100 % statique (Vite, TypeScript, three.js), sans IA ni serveur à l'exécution.

## À lire avant de coder

- `GLOSSARY.md` : le vocabulaire du jeu, à reprendre tel quel dans le code (types, fonctions, textes).
- `docs/SPEC.md` : les règles du jeu et les exigences mobile, accessibilité et performance.
- `docs/adr/` : les décisions difficiles à défaire.
- `src/contracts.ts` : les types partagés entre modules. Ne le modifier qu'en accord avec tous les modules qui l'utilisent.

## Architecture

- `src/data/` : jeu de données JSON et sa validation.
- `src/core/` : règles d'une partie (liens, progression, indices, invitation).
- `src/plan/` : génération du plan (types de salles, emboîtement).
- `src/scene/` : rendu three.js, déplacement, effets ; implémente `Scene3D`.
- `src/sculptures/` : une fabrique par œuvre dans `oeuvres/<id>.ts`, plus une fabrique générique.
- `src/ui/` : interface HTML par-dessus la scène ; implémente `Interface2D`.
- `src/main.ts` : le seul endroit qui relie les modules entre eux.
- `demo/*.html` : pages de développement d'un module isolé (non publiées).

Frontières : `data`, `core` et `plan` n'importent ni three ni le DOM (ils sont testés sous Node). `scene` n'importe pas `ui`, `ui` n'importe ni `scene` ni three. Les modules communiquent par les types de `contracts.ts`.

## Conventions

- Mobile d'abord : tout se joue au doigt en portrait 360 px, sans survol. Le jury peut ouvrir le site sur un téléphone.
- Accessibilité : tout se joue aussi sans viser en 3D (carnet et plan) et au clavier ; le sujet exige un musée « accessible au plus grand nombre ».
- Aléatoire : uniquement `src/aleatoire.ts` à graine, jamais `Math.random`, car la graine et l'historique doivent reconstruire le même musée pour l'invitation.
- Aucune requête réseau à l'exécution : tout est dans le bundle (le site doit tourner tel quel sur le site pérenne).
- Textes en français avec l'apostrophe typographique ’ ; la validation des données la vérifie.

## Commandes

- `pnpm dev` expose le site sur le réseau local, pour tester sur un téléphone.
- `pnpm check` : types et tests. `pnpm build` : bundle dans `dist/`.
- `pnpm capture <chemin> [sortie]` : lance le site dans Chromium, capture desktop et mobile en PNG et liste les erreurs console. C'est le seul moyen de voir le rendu WebGL dans ce dépôt.
- `pnpm parcours [-- --webkit]` joue une partie complète au format mobile (lien, salle, indice, reprise, inauguration, visite) ; `pnpm accessibilite` passe axe-core sur chaque écran. Les deux doivent passer avant un push qui touche `main.ts`, `ui` ou `scene`.
- Le condenseur rtk casse la sortie de `vitest run <fichier>` : lancer `rtk proxy pnpm exec vitest run <chemin>`.
- `pnpm deployer` met en ligne sur https://ratiscope.ratiscrum.fr (aussi https://ratiscope.vercel.app), l'adresse vers laquelle pointent les invitations et l'aperçu de partage. Le dépôt privé d'organisation ne peut pas être relié à Vercel en offre gratuite : un push ne redéploie pas, il faut lancer cette commande (compte Vercel connecté sur la machine).

## Definition of Done

- `pnpm check` et `pnpm build` passent.
- Les tests unitaires couvrent tout comportement nouveau ou modifié de `data`, `core` et `plan`.
- Un changement visuel a été regardé sur une capture mobile.
- Update this CLAUDE.md only when the architecture or a repo-wide convention not discoverable from the code changes; feature knowledge goes to `.claude/rules`, skills or docs.
