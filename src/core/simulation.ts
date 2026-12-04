/**
 * Joueur simulé, pour les tests et la démo du plan : il se rend dans une salle au hasard, y découvre
 * les réussites dans l'ombre, puis relie deux œuvres de son carnet (une recette valide une fois sur deux).
 */
import { aleatoire, choisir, deriver } from '../aleatoire';
import type { EtatVisuel, Id, JeuDeDonnees, Partie, ResultatLien } from '../contracts';
import { nouvellePartie } from './index';

export interface Coup {
  a: Id;
  b: Id;
  depuis: string;
  /** Ce que le joueur voyait juste avant le lien. */
  avant: { etatVisuelDuSouvenir: EtatVisuel | null };
  resultat: ResultatLien;
}

export interface OptionsSimulation {
  /** Arrête la partie après ce nombre de souvenirs retrouvés. */
  retrouves?: number;
  /** Probabilité de faire un lien qui correspond à une recette, quand il en existe un. */
  partValide?: number;
  maxCoups?: number;
  /** Appelé après chaque coup. */
  apresCoup?: (partie: Partie, coup: Coup) => void;
}

export function simulerPartie(donnees: JeuDeDonnees, graine: number, options: OptionsSimulation = {}): { partie: Partie; coups: number } {
  const { retrouves: objectif = Infinity, partValide = 0.5, maxCoups = 20000, apresCoup } = options;
  const partie = nouvellePartie(donnees, graine);
  const joueur = aleatoire(deriver(graine, 'joueur'));
  const nbSouvenirs = donnees.oeuvres.filter((o) => o.nature === 'souvenir').length;
  let coups = 0;
  while (coups < maxCoups) {
    const etat = partie.etat();
    if (etat.retrouves.length >= Math.min(objectif, nbSouvenirs)) break;
    const salle = choisir(joueur, partie.plan().salles);
    for (const s of salle.socles) partie.decouvrir(s.oeuvre);

    const carnet = partie.etat().carnet;
    const dansCarnet = new Set(carnet);
    const retrouves = new Set(etat.retrouves.map((r) => r.souvenir));
    const valides = donnees.recettes.filter((r) => dansCarnet.has(r.a) && dansCarnet.has(r.b) && !retrouves.has(r.donne));
    let a: Id;
    let b: Id;
    if (valides.length && joueur() < partValide) {
      ({ a, b } = choisir(joueur, valides));
    } else {
      // Comme l'interface, le joueur évite le plus souvent une paire déjà essayée.
      let essais = 0;
      do {
        a = choisir(joueur, carnet);
        b = choisir(joueur, carnet);
      } while (partie.dejaEssaye(a, b) && ++essais < 5);
    }
    const recette = donnees.recettes.find((r) => (r.a === a && r.b === b) || (r.a === b && r.b === a));
    const avant = { etatVisuelDuSouvenir: recette ? partie.etatVisuel(recette.donne) : null };
    const resultat = partie.lier(a, b, salle.id);
    coups++;
    apresCoup?.(partie, { a, b, depuis: salle.id, avant, resultat });
  }
  return { partie, coups };
}
