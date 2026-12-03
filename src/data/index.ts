import type { Etiquette, Hall, JeuDeDonnees, Recette, Reussite, Souvenir } from '../contracts';
import etiquettes from './etiquettes.json';
import hall from './hall.json';
import recettes from './recettes.json';
import reussites from './reussites.json';
import souvenirs from './souvenirs.json';

/** Le jeu de données du jeu. Les fichiers JSON omettent `nature`, ajoutée ici. */
export const DONNEES: JeuDeDonnees = {
  oeuvres: [
    ...(reussites as Omit<Reussite, 'nature'>[]).map((r): Reussite => ({ ...r, nature: 'reussite' })),
    ...(souvenirs as Omit<Souvenir, 'nature'>[]).map((s): Souvenir => ({ ...s, nature: 'souvenir' })),
  ],
  recettes: recettes as Recette[],
  etiquettes: etiquettes as Etiquette[],
  hall: hall as unknown as Hall,
};
