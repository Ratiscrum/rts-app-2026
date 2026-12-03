# Sources d'assets libres pour le musée 2006 → 2046

Légende vérification : OK = licence lue sur la page officielle ou dans le dépôt officiel pendant cette recherche ; NV = non vérifié automatiquement (page rendue en JavaScript ou inaccessible), à contrôler à la main avant usage.

| Source | Licence | Attribution | Style | Formats | Idéal pour | Vérif. |
|---|---|---|---|---|---|---|
| Kenney (kenney.nl) | CC0 (FAQ : « public domain licensed (CC0) ») | Non requise | Low-poly stylisé très cohérent | GLB, FBX, OBJ selon le pack | Space Kit, Furniture Kit, UI, audio : base d'un musée entier | OK |
| Quaternius | CC0 ou « QAL » selon le kit (FAQ), QAL interdit la revente directe | Non requise | Low-poly doux | glTF, FBX, OBJ, Blend | Robots, personnages, props sci-fi, ville | OK |
| KayKit (Kay Lousberg) | CC0 (README et LICENSE.txt des dépôts GitHub) | Non requise | Low-poly pastel, texture atlas | glTF+bin (+ GLB pour les personnages), FBX, OBJ | Space Base Bits (modules, socles), personnages | OK |
| Poly Pizza | CC0 et CC-BY mélangés, par modèle | CC-BY : oui | Low-poly hétérogène (agrège Kenney, Quaternius, Google Poly) | GLB | Recherche rapide d'un objet précis | NV (page JS) |
| Poly Haven | CC0 (page /license : « CC0 means absolute freedom ») | Non requise | Photoréaliste, lourd | glTF+bin+textures, HDRI, textures | HDRI d'éclairage, textures de sol, pas les props | OK |
| ambientCG | CC0 1.0 (docs.ambientcg.com/license) | Non requise | Textures PBR réalistes | JPG/PNG, quelques modèles | Matériaux de sol, murs, marbre | OK |
| Sketchfab (filtre CC0/CC-BY) | Par modèle : CC0, CC-BY, etc. | CC-BY : oui, auteur + lien | Hétérogène | glTF/GLB (téléchargement avec compte) | Pièce unique introuvable ailleurs | NV (compte requis) |
| OpenGameArt | Par fichier : CC0, CC-BY, CC-BY-SA, GPL | Selon licence | Hétérogène | Variés | Sons, musique, sprites | OK (FAQ liste CC0/CC-BY/GPL) |
| game-icons.net | CC BY 3.0 | Oui, créditer les auteurs | Icônes noir et blanc | SVG, PNG | Icônes de jeu | OK |
| OpenMoji | CC BY-SA 4.0 | Oui, et partage à l'identique des dérivés | Emojis colorés | SVG, PNG | Pictos rapides (attention au share-alike) | OK |
| Kenney UI / Game Icons | CC0 | Non requise | Flat, cohérent avec Kenney | PNG, SVG | Interface et icônes | OK (FAQ Kenney) |
| Kenney Audio | CC0 | Non requise | Bruitages UI et jeu | OGG, WAV | Clics, portes, ambiance | OK (FAQ Kenney) |
| Freesound | Par son : CC0, CC-BY, CC-BY-NC | CC-BY : oui ; NC interdit en usage commercial | Tout | WAV, MP3, OGG | Ambiances précises : filtrer sur CC0 | OK |
| Sonniss GDC Audio | Licence royalty-free propre à Sonniss (pas CC0) | À lire dans leur licence | Pro, très qualitatif | WAV | Gros packs sonores | NV (page inaccessible) |

## Recommandation pour une nuit

Prendre un seul auteur comme base : **Kenney** (Space Kit + Furniture Kit + UI + Audio, tout CC0, GLB direct) complété par **KayKit** (Space Base Bits pour modules et socles, personnages en GLB). Ces deux styles sont proches (low-poly, couleurs unies ou atlas simple) et tout est CC0, donc aucun crédit à gérer. Le téléchargement des packs Kenney exige un clic manuel sur le site ; KayKit est récupérable directement depuis GitHub.

## Pièges

- **Mélange de styles** : le Poly Haven de la galerie (70 000 polygones, textures photo) détonne à côté d'un KayKit (quelques centaines de polygones). Réserver Poly Haven aux HDRI et textures.
- **Poids** : le personnage KayKit Rogue fait 3,5 Mo, les modules de décor moins de 100 Ko. Compter le budget total avant d'ajouter des packs ; charger en différé les personnages.
- **Licences à créditer** : tout CC-BY (Poly Pizza, Sketchfab, game-icons.net, Freesound) demande une page « Crédits » ; OpenMoji CC-BY-SA impose le partage à l'identique. Garder une ligne par asset dès l'import.
- **Quaternius** : vérifier CC0 ou QAL kit par kit.
- **Compression** : GLB brut sans Draco/meshopt est le plus simple en une nuit. Si le poids pose problème, `gltf-transform optimize` (meshopt, textures WebP) ; dans three.js il faut alors brancher DRACOLoader ou MeshoptDecoder, sinon le modèle ne s'affiche pas.
- **glTF multi-fichiers** : les assets KayKit sont en glTF + .bin + texture ; les convertir en GLB (ici fait par un petit script) évite les chemins relatifs cassés.
