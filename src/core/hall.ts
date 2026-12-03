import { aleatoire, choisir, deriver, melanger } from '../aleatoire';
import type { Hall, Id, JeuDeDonnees } from '../contracts';

/**
 * Hall d'une nouvelle partie : un fantôme qu'une recette entre deux réussites fait retrouver, ces deux
 * réussites, et une troisième qui partage de préférence une étiquette avec un souvenir accessible ensuite.
 * Repli sur le hall du jeu de données si aucune recette ne relie deux réussites.
 */
export function tirerHall(donnees: JeuDeDonnees, graine: number): Hall {
  const rng = aleatoire(deriver(graine, 'hall'));
  const parId = new Map(donnees.oeuvres.map((o) => [o.id, o] as const));
  const estReussite = (id: Id): boolean => parId.get(id)?.nature === 'reussite';
  const departs = donnees.recettes.filter((r) => r.a !== r.b && estReussite(r.a) && estReussite(r.b) && parId.get(r.donne)?.nature === 'souvenir');
  if (!departs.length) return donnees.hall;

  // Fantôme tiré parmi les souvenirs (pas parmi les recettes) : chacun a la même chance.
  const fantomes = [...new Set(departs.map((r) => r.donne))];
  const fantome = choisir(rng, fantomes);
  const recette = choisir(rng, departs.filter((r) => r.donne === fantome));

  // Souvenirs accessibles ensuite : une recette dont chaque ingrédient est une réussite ou le fantôme du hall.
  const accessibles = donnees.recettes
    .filter((r) => r.donne !== fantome && [r.a, r.b].every((id) => id === fantome || estReussite(id)))
    .map((r) => r.donne);
  const etiquettesUtiles = new Set(accessibles.flatMap((id) => parId.get(id)?.etiquettes ?? []));
  const autres = donnees.oeuvres.filter((o) => o.nature === 'reussite' && o.id !== recette.a && o.id !== recette.b);
  if (!autres.length) return donnees.hall;
  const utiles = autres.filter((o) => o.etiquettes.some((e) => etiquettesUtiles.has(e)));
  const troisieme = choisir(rng, utiles.length ? utiles : autres).id;

  return { reussites: melanger(rng, [recette.a, recette.b, troisieme]) as [Id, Id, Id], fantome };
}

/** Le hall est jouable : 3 réussites distinctes du jeu de données et un souvenir qu'une recette entre deux d'entre elles fait retrouver. */
export function hallValide(donnees: JeuDeDonnees, hall: unknown): hall is Hall {
  if (typeof hall !== 'object' || hall === null) return false;
  const { reussites, fantome } = hall as Record<string, unknown>;
  if (!Array.isArray(reussites) || reussites.length !== 3 || typeof fantome !== 'string') return false;
  if (!reussites.every((id) => typeof id === 'string') || new Set(reussites).size !== 3) return false;
  const parId = new Map(donnees.oeuvres.map((o) => [o.id, o] as const));
  if (!reussites.every((id: string) => parId.get(id)?.nature === 'reussite') || parId.get(fantome)?.nature !== 'souvenir') return false;
  return donnees.recettes.some((r) => r.donne === fantome && reussites.includes(r.a) && reussites.includes(r.b));
}
