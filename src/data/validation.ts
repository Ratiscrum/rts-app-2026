import type { Id, JeuDeDonnees, Oeuvre } from '../contracts';

export interface RapportValidation {
  erreurs: string[];
  avertissements: string[];
}

/** Taille visée du jeu de données ; en dessous, simple avertissement. */
export const OBJECTIFS = { reussites: 20, souvenirs: 40, recettes: 80 } as const;

const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const EMOJI = /\p{Extended_Pictographic}/u;

/** Clé d'une paire non ordonnée. */
export function clePaire(a: Id, b: Id): string {
  return a < b ? `${a}+${b}` : `${b}+${a}`;
}

export function valider(d: JeuDeDonnees): RapportValidation {
  const erreurs: string[] = [];
  const avertissements: string[] = [];

  const vocabulaire = new Set<string>();
  for (const e of d.etiquettes) {
    if (!ID.test(e.id)) erreurs.push(`Étiquette « ${e.id} » : identifiant invalide (kebab-case ASCII attendu)`);
    if (vocabulaire.has(e.id)) erreurs.push(`Étiquette « ${e.id} » en double`);
    if (!e.libelle.trim()) erreurs.push(`Étiquette « ${e.id} » : libellé vide`);
    vocabulaire.add(e.id);
  }
  if (vocabulaire.size > 30) avertissements.push(`${vocabulaire.size} étiquettes : au-delà de 30, les indices deviennent flous`);

  const parId = new Map<Id, Oeuvre>();
  const titres = new Set<string>();
  for (const o of d.oeuvres) {
    const ou = `Œuvre « ${o.id} »`;
    if (!ID.test(o.id)) erreurs.push(`${ou} : identifiant invalide (kebab-case ASCII attendu)`);
    if (parId.has(o.id)) erreurs.push(`${ou} : identifiant en double`);
    parId.set(o.id, o);
    if (!o.titre.trim() || o.titre.length > 40) erreurs.push(`${ou} : titre vide ou de plus de 40 caractères`);
    if (titres.has(o.titre.toLowerCase())) erreurs.push(`${ou} : titre déjà utilisé`);
    titres.add(o.titre.toLowerCase());
    if (o.cartel.length < 20 || o.cartel.length > 220) erreurs.push(`${ou} : cartel de ${o.cartel.length} caractères (20 à 220 attendus)`);
    if (/'/.test(o.titre + o.cartel)) erreurs.push(`${ou} : apostrophe droite ' (utiliser ’)`);
    if (!EMOJI.test(o.emoji) || [...o.emoji].length > 8) erreurs.push(`${ou} : emoji invalide`);
    if (o.etiquettes.length < 2 || o.etiquettes.length > 5) erreurs.push(`${ou} : ${o.etiquettes.length} étiquettes (2 à 5 attendues)`);
    if (new Set(o.etiquettes).size !== o.etiquettes.length) erreurs.push(`${ou} : étiquette en double`);
    for (const e of o.etiquettes) if (!vocabulaire.has(e)) erreurs.push(`${ou} : étiquette inconnue « ${e} »`);
    if (o.nature === 'reussite') {
      if (!Number.isInteger(o.annee) || o.annee < 2006 || o.annee > 2026) erreurs.push(`${ou} : une réussite date de 2006 à 2026 (${o.annee})`);
      if (!o.sources.length || o.sources.some((s) => !s.startsWith('https://'))) erreurs.push(`${ou} : au moins une source https attendue`);
    } else if (o.nature === 'souvenir') {
      if (!Number.isInteger(o.annee) || o.annee < 2027 || o.annee > 2046) erreurs.push(`${ou} : un souvenir date de 2027 à 2046 (${o.annee})`);
      if (typeof o.recit !== 'string' || o.recit.length < 80 || o.recit.length > 420) {
        erreurs.push(`${ou} : récit de ${o.recit?.length ?? 0} caractères (80 à 420 attendus)`);
      } else if (/'/.test(o.recit)) {
        erreurs.push(`${ou} : apostrophe droite ' dans le récit (utiliser ’)`);
      }
    } else {
      erreurs.push(`${ou} : nature inconnue`);
    }
  }

  const paires = new Set<string>();
  const nbRecettes = new Map<Id, number>();
  d.recettes.forEach((r, i) => {
    const re = `Recette ${i + 1} (${r.a} + ${r.b} → ${r.donne})`;
    const a = parId.get(r.a);
    const b = parId.get(r.b);
    const s = parId.get(r.donne);
    if (!a || !b || !s) {
      erreurs.push(`${re} : œuvre inconnue`);
      return;
    }
    if (r.a === r.b) erreurs.push(`${re} : une œuvre ne se lie pas à elle-même`);
    if (s.nature !== 'souvenir') erreurs.push(`${re} : une recette donne un souvenir`);
    if (r.donne === r.a || r.donne === r.b) erreurs.push(`${re} : un souvenir ne sert pas à se retrouver lui-même`);
    const cle = clePaire(r.a, r.b);
    if (paires.has(cle)) erreurs.push(`${re} : paire déjà utilisée par une autre recette`);
    paires.add(cle);
    if (s.annee < Math.max(a.annee, b.annee)) erreurs.push(`${re} : le souvenir (${s.annee}) précède un de ses ingrédients`);
    if (!s.etiquettes.some((e) => a.etiquettes.includes(e) || b.etiquettes.includes(e))) {
      avertissements.push(`${re} : aucune étiquette commune avec ses ingrédients, les indices n’y mèneront pas`);
    }
    nbRecettes.set(r.donne, (nbRecettes.get(r.donne) ?? 0) + 1);
  });
  for (const o of d.oeuvres) {
    if (o.nature === 'souvenir' && !nbRecettes.get(o.id)) erreurs.push(`Souvenir « ${o.id} » : aucune recette ne le fait retrouver`);
  }

  const h = d.hall;
  if (new Set(h.reussites).size !== 3) erreurs.push('Hall : 3 réussites distinctes attendues');
  for (const id of h.reussites) if (parId.get(id)?.nature !== 'reussite') erreurs.push(`Hall : « ${id} » n’est pas une réussite`);
  if (parId.get(h.fantome)?.nature !== 'souvenir') {
    erreurs.push(`Hall : « ${h.fantome} » n’est pas un souvenir`);
  } else if (!d.recettes.some((r) => r.donne === h.fantome && h.reussites.includes(r.a) && h.reussites.includes(r.b))) {
    erreurs.push('Hall : aucune recette entre deux réussites du hall ne fait retrouver son fantôme');
  }

  // Chaque souvenir doit pouvoir être retrouvé à partir des réussites, de proche en proche.
  const atteints = new Set(d.oeuvres.filter((o) => o.nature === 'reussite').map((o) => o.id));
  let progres = true;
  while (progres) {
    progres = false;
    for (const r of d.recettes) {
      if (!atteints.has(r.donne) && atteints.has(r.a) && atteints.has(r.b)) {
        atteints.add(r.donne);
        progres = true;
      }
    }
  }
  for (const o of d.oeuvres) {
    if (o.nature === 'souvenir' && !atteints.has(o.id)) erreurs.push(`Souvenir « ${o.id} » : impossible à retrouver à partir des réussites`);
  }

  const nbReussites = d.oeuvres.filter((o) => o.nature === 'reussite').length;
  const nbSouvenirs = d.oeuvres.length - nbReussites;
  if (nbReussites < OBJECTIFS.reussites) avertissements.push(`${nbReussites} réussites sur ${OBJECTIFS.reussites} visées`);
  if (nbSouvenirs < OBJECTIFS.souvenirs) avertissements.push(`${nbSouvenirs} souvenirs sur ${OBJECTIFS.souvenirs} visés`);
  if (d.recettes.length < OBJECTIFS.recettes) avertissements.push(`${d.recettes.length} recettes sur ${OBJECTIFS.recettes} visées`);

  return { erreurs, avertissements };
}
