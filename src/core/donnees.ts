import type { Id, JeuDeDonnees, Oeuvre, Recette } from '../contracts';
import { clePaire } from '../data/validation';

/** Accès rapides au jeu de données, calculés une fois par partie. */
export interface Index {
  parId: Map<Id, Oeuvre>;
  /** Clé de paire (clePaire) → recette. */
  parPaire: Map<string, Recette>;
  parSouvenir: Map<Id, Recette[]>;
  /** Identifiants dans l'ordre du jeu de données. */
  reussites: Id[];
  souvenirs: Id[];
}

export function indexer(d: JeuDeDonnees): Index {
  const parId = new Map(d.oeuvres.map((o) => [o.id, o] as const));
  const parPaire = new Map<string, Recette>();
  const parSouvenir = new Map<Id, Recette[]>();
  for (const r of d.recettes) {
    const cle = clePaire(r.a, r.b);
    if (!parPaire.has(cle)) parPaire.set(cle, r);
    const liste = parSouvenir.get(r.donne) ?? [];
    liste.push(r);
    parSouvenir.set(r.donne, liste);
  }
  return {
    parId,
    parPaire,
    parSouvenir,
    reussites: d.oeuvres.filter((o) => o.nature === 'reussite').map((o) => o.id),
    souvenirs: d.oeuvres.filter((o) => o.nature === 'souvenir').map((o) => o.id),
  };
}
