# Pipelines d'assets pour la Nuit de l'Info 2026

## Ce qui a été réellement testé
- Figma MCP / Weave : `weave_find_model` renvoie « compte Figma non lié à Weave » (lien à ouvrir par l'utilisateur : https://app.weavy.ai/connect/figma). Aucun modèle texte->image ni image->3D n'a pu être listé ni lancé.
- `generate_image` (Figma) : consomme des crédits Figma AI payants sur le plan du fichier cible, et exigerait de créer un fichier dans un plan Figma payant : non lancé (règle « arrêt si crédits payants »). Modèles proposés : gpt-image-2.5-flare/sunburst, gemini-3.1-flash(-lite)-image. Aucun fichier brouillon créé.
- Voie code procédural : 3 GLB générés (`outputs/*.glb`, en-tête `glTF` vérifié, 14-40 Ko). Validation visuelle non faite (pas de navigateur) : ouvrir `index.html`.

## Comparatif (chiffres issus de blogs tiers, à revérifier chez l'éditeur ; les sources se contredisent)
| Voie | Qualité | Temps/asset | Coût / quota gratuit | Licence des sorties | Format | Réaliste en une nuit |
|---|---|---|---|---|---|---|
| Code three.js / GLB procédural par LLM | Low-poly propre, stylé, cohérent, contrôle total | 1-3 min de prompt + itérations | 0 | Les vôtres | GLB / code | Oui, la plus sûre |
| Meshy (web/API) | Bonne, texturée | ~1-3 min | Gratuit ~100 crédits/mois, peu de téléchargements | Gratuit : CC BY 4.0 ou non commercial selon sources ; payant : commercial | GLB, FBX, OBJ | Oui pour 3-5 assets, vérifier la licence |
| Tripo (web/API) | Bonne, topologie propre | ~1 min | 200-300 crédits/mois ; 2 000 crédits API à l'inscription (selon source) | CC BY 4.0 ou non commercial selon sources | GLB | Oui |
| Rodin / Hyper3D | Très bonne | 1-3 min | ~10 crédits à l'inscription, paiement au téléchargement | Contradictoire | GLB | Limité par crédits |
| TRELLIS / TRELLIS.2 (open source, démo HF Space) | Bonne | 30-90 s + files d'attente | Gratuit (quota GPU HF, file) | MIT (selon sources) | GLB | Oui, si file HF courte |
| Hunyuan3D-2 / 2.1 (HF Space) | Très bonne, PBR en 2.1 | 1-3 min | Gratuit | Licence Tencent communautaire : exclue UE/UK/Corée, donc à éviter en France | GLB/OBJ | Non pour licence |
| Stable Fast 3D / SPAR3D | Correcte, très rapide (<1 s en local) | secondes | Gratuit | Stability Community License (< 1 M$ de CA, inscription) | GLB | Oui |

## Recommandation de la nuit
1. Base fiable : le LLM écrit les modèles en three.js procédural / script GLB (low-poly, palette nuit imposée), 5-10 min par invention, 0 risque de licence. Palette et socle de musée communs en constantes.
2. Bonus pour 2-3 pièces « héros » : image IA (Gemini/GPT image, fond uni neutre, vue 3/4) -> TRELLIS ou Tripo (démo HF/web) -> GLB -> décimation + compression Draco/meshopt (`gltf-transform optimize`) -> `GLTFLoader` + `DRACOLoader`. Estimation 5-10 min par asset en comptant les essais (non mesuré ici).
3. Garde-fou : attribuer CC BY dans les crédits du jeu si l'outil le demande ; pas de Hunyuan (licence).
4. Prévoir l'accord utilisateur pour lier Weave (une fois) avant la nuit, et tester la file HF à l'avance.

## Sources
https://www.3daistudio.com/3d-generator-ai-comparison-alternatives-guide/is-meshy-ai-free · https://www.tripo3d.ai/blog/commercial-use-ai-3d-models · https://www.costbench.com/software/ai-3d-generation/rodin-hyper3d/ · https://huggingface.co/mrbrz/Hunyuan3D-2.1 · https://www.creativeainews.com/articles/best-open-source-ai-3d-models-2026/
