# Ratiscope

*Le musée des souvenirs*, par l’équipe Ratiscrum.

Projet de La Nuit de l’Info 2026, sujet « le musée des réussites de l’Humanité » (`La Nuit de l’Info 2026 - Sujet.pdf`).

Vous revenez de 2046 et vos souvenirs s’effacent. Dans un musée plongé dans l’oubli, vous reliez les réussites réelles de 2006 à 2026 pour retrouver les avancées de 2027 à 2046. Chaque souvenir retrouvé fait naître une salle : votre musée prend la forme de votre parcours. Inaugurez-le, puis envoyez l’invitation pour que d’autres le visitent.

## Jouer

- Touchez une œuvre pour la retenir, puis une autre pour les relier. Le carnet permet les mêmes gestes sans viser en 3D.
- Un lien qui ne mène à rien donne un indice : un fantôme grésille et un mot de son cartel se révèle.
- Dès 5 souvenirs retrouvés, inaugurez votre musée et partagez l’invitation.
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
