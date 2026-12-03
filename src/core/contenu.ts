import { choisir, melanger } from '../aleatoire';
import type { Aleatoire } from '../aleatoire';
import type { Id } from '../contracts';
import type { OeuvreAPlacer } from '../plan';
import type { Index } from './donnees';

export const FANTOMES_PAR_SALLE = 2;
export const REUSSITES_PAR_SALLE = 2;

export interface EtatContenu {
  index: Index;
  /** Œuvres déjà posées sur un socle, toutes salles confondues. */
  placees: ReadonlySet<Id>;
  /** Souvenirs retrouvés, y compris celui qui fait naître la salle. */
  retrouves: ReadonlySet<Id>;
}

interface Acces {
  /** Nombre de réussites à placer pour que le souvenir devienne faisable ; Infinity si une recette n'y suffit pas. */
  cout: number;
  manquantes: Id[];
}

/**
 * Ce qu'il faut encore placer pour pouvoir retrouver `souvenir` : sa recette la moins coûteuse,
 * dont chaque ingrédient est soit disponible (réussite placée, souvenir retrouvé), soit une réussite pas encore placée.
 */
export function acces(e: EtatContenu, souvenir: Id): Acces {
  let meilleur: Acces = { cout: Infinity, manquantes: [] };
  for (const r of e.index.parSouvenir.get(souvenir) ?? []) {
    const manquantes: Id[] = [];
    let possible = true;
    for (const id of [r.a, r.b]) {
      if (estDisponible(e, id)) continue;
      if (e.index.parId.get(id)?.nature === 'reussite' && !e.placees.has(id)) manquantes.push(id);
      else possible = false;
    }
    if (possible && manquantes.length < meilleur.cout) meilleur = { cout: manquantes.length, manquantes };
  }
  return meilleur;
}

/** Ingrédient utilisable dès maintenant : réussite placée dans une salle ou souvenir retrouvé. */
export function estDisponible(e: EtatContenu, id: Id): boolean {
  return e.retrouves.has(id) || (e.placees.has(id) && e.index.parId.get(id)?.nature === 'reussite');
}

/** Fantômes présents dans le musée : souvenirs placés et pas encore retrouvés. */
export function fantomes(e: EtatContenu): Id[] {
  return e.index.souvenirs.filter((id) => e.placees.has(id) && !e.retrouves.has(id));
}

/** Invariant de non-blocage : au moins un fantôme présent a une recette dont les deux ingrédients sont disponibles. */
export function invariantTenu(e: EtatContenu): boolean {
  if (e.index.souvenirs.every((id) => e.retrouves.has(id))) return true;
  return fantomes(e).some((id) => acces(e, id).cout === 0);
}

/**
 * Contenu d'une salle qui naît du souvenir `souvenir` : lui-même s'il n'était dans aucune salle,
 * jusqu'à 2 nouveaux fantômes et jusqu'à 2 réussites pas encore placées.
 * Si plus aucun fantôme présent n'est faisable, le contenu le rend à nouveau possible : un fantôme
 * (présent ou nouveau) dont les ingrédients manquants sont des réussites posées dans cette salle.
 * Ordre : le souvenir de la salle, les fantômes, puis les réussites.
 */
export function choisirContenu(e: EtatContenu, souvenir: Id, rng: Aleatoire): OeuvreAPlacer[] {
  const contenu: OeuvreAPlacer[] = [];
  const placees = new Set(e.placees);
  if (!placees.has(souvenir)) {
    contenu.push({ oeuvre: souvenir, role: 'fantome' });
    placees.add(souvenir);
  }
  const etat: EtatContenu = { ...e, placees };
  const nonPlaces = e.index.souvenirs.filter((id) => !placees.has(id));

  const nouveaux: Id[] = [];
  let requises: Id[] = [];
  if (!invariantTenu(etat)) {
    const options = [...fantomes(etat), ...nonPlaces].map((id) => ({ id, ...acces(etat, id) })).filter((o) => o.cout <= REUSSITES_PAR_SALLE);
    if (options.length) {
      const min = Math.min(...options.map((o) => o.cout));
      const choix = choisir(rng, options.filter((o) => o.cout === min));
      requises = choix.manquantes;
      if (!placees.has(choix.id)) nouveaux.push(choix.id);
    }
  }

  while (nouveaux.length < FANTOMES_PAR_SALLE) {
    const restants = nonPlaces.filter((id) => !nouveaux.includes(id));
    if (!restants.length) break;
    const proches = restants.filter((id) => acces(etat, id).cout <= REUSSITES_PAR_SALLE);
    nouveaux.push(choisir(rng, proches.length ? proches : restants));
  }

  const reussites: Id[] = [...requises];
  const ajouter = (id: Id): void => {
    if (!reussites.includes(id)) reussites.push(id);
  };
  for (const id of nouveaux) acces(etat, id).manquantes.forEach(ajouter);
  for (const id of melanger(rng, e.index.reussites.filter((r) => !placees.has(r)))) ajouter(id);

  for (const id of nouveaux) contenu.push({ oeuvre: id, role: 'fantome' });
  for (const id of reussites.slice(0, REUSSITES_PAR_SALLE)) contenu.push({ oeuvre: id, role: 'reussite' });
  return contenu;
}
