/**
 * Jeu de données synthétique et valide, pour éprouver le cœur et le plan sans attendre le vrai :
 * des réussites, des souvenirs répartis en niveaux (un souvenir de niveau n demande un souvenir de
 * niveau n − 1), puis des recettes supplémentaires tirées au hasard.
 */
import { aleatoire, choisir, entier, melanger } from '../aleatoire';
import type { Etiquette, Id, JeuDeDonnees, Recette, Reussite, Souvenir } from '../contracts';
import { clePaire } from '../data/validation';

export interface OptionsSynthetique {
  reussites?: number;
  /** Nombre de souvenirs par niveau de profondeur. */
  niveaux?: number[];
  recettes?: number;
}

const ETIQUETTES: Etiquette[] = [
  ['energie', 'énergie'], ['eau', 'eau'], ['climat', 'climat'], ['sante', 'santé'], ['savoir', 'savoir'],
  ['langage', 'langage'], ['espace', 'espace'], ['cooperation', 'coopération'], ['matiere', 'matière'],
  ['vivant', 'vivant'], ['ville', 'ville'], ['numerique', 'numérique'],
].map(([id, libelle]) => ({ id: id as string, libelle: libelle as string }));

export function jeuSynthetique(graine: number, options: OptionsSynthetique = {}): JeuDeDonnees {
  const { reussites: nbReussites = 20, niveaux = [14, 12, 9, 5], recettes: nbRecettes = 80 } = options;
  const rng = aleatoire(graine);
  const ids = ETIQUETTES.map((e) => e.id);
  const tirerEtiquettes = (n: number): string[] => melanger(rng, ids).slice(0, n);

  const reussites: Reussite[] = Array.from({ length: nbReussites }, (_, i) => ({
    id: `reussite-${i}`,
    nature: 'reussite',
    titre: `La réussite numéro ${i}`,
    annee: 2006 + (i % 21),
    cartel: `Une réussite synthétique numéro ${i}, inventée pour éprouver toutes les règles du musée des souvenirs.`,
    etiquettes: tirerEtiquettes(2 + entier(rng, 2)),
    emoji: '🏆',
    sources: [`https://example.org/reussite-${i}`],
  }));

  const souvenirs: Souvenir[] = [];
  const recettes: Recette[] = [];
  const paires = new Set<string>();
  const ajouterRecette = (a: Id, b: Id, donne: Id): boolean => {
    const cle = clePaire(a, b);
    if (a === b || a === donne || b === donne || paires.has(cle)) return false;
    paires.add(cle);
    recettes.push({ a, b, donne });
    return true;
  };

  let numero = 0;
  let precedent: Souvenir[] = [];
  niveaux.forEach((taille, niveau) => {
    const courant: Souvenir[] = [];
    const anterieurs = [...reussites, ...souvenirs];
    for (let k = 0; k < taille; k++) {
      const i = numero++;
      let a: Reussite | Souvenir;
      let b: Reussite | Souvenir;
      do {
        if (i === 0) {
          a = reussites[0] as Reussite;
          b = reussites[1] as Reussite;
        } else if (niveau === 0) {
          [a, b] = melanger(rng, reussites).slice(0, 2) as [Reussite, Reussite];
        } else {
          a = choisir(rng, precedent);
          b = choisir(rng, anterieurs.filter((o) => o !== a));
        }
      } while (paires.has(clePaire(a.id, b.id)));
      const etiquettes = [...new Set([choisir(rng, a.etiquettes), choisir(rng, b.etiquettes), ...tirerEtiquettes(1 + entier(rng, 2))])].slice(0, 4);
      const souvenir: Souvenir = {
        id: `souvenir-${i}`,
        nature: 'souvenir',
        titre: `Le souvenir numéro ${i}`,
        annee: Math.max(a.annee, b.annee, 2027 + niveau * 5) + entier(rng, 3),
        cartel: `Un souvenir synthétique numéro ${i}, aperçu en 2046 et attendu dans une salle du musée.`,
        recit: `Je me souviens du souvenir numéro ${i} : en 2046, il faisait partie du quotidien. Personne ne se rappelait plus le temps où il n’existait pas.`,
        etiquettes,
        emoji: '🔮',
      };
      souvenir.annee = Math.min(souvenir.annee, 2046);
      ajouterRecette(a.id, b.id, souvenir.id);
      souvenirs.push(souvenir);
      courant.push(souvenir);
    }
    precedent = courant;
  });

  const oeuvres = [...reussites, ...souvenirs];
  for (let essais = 0; recettes.length < nbRecettes && essais < nbRecettes * 50; essais++) {
    const s = choisir(rng, souvenirs);
    const possibles = oeuvres.filter((o) => o.id !== s.id && o.annee <= s.annee);
    if (possibles.length < 2) continue;
    const [a, b] = melanger(rng, possibles) as [Reussite | Souvenir, Reussite | Souvenir];
    ajouterRecette(a.id, b.id, s.id);
  }

  const premier = souvenirs[0] as Souvenir;
  return {
    oeuvres,
    recettes,
    etiquettes: ETIQUETTES,
    hall: { reussites: [reussites[0]?.id ?? '', reussites[1]?.id ?? '', reussites[2]?.id ?? ''], fantome: premier.id },
  };
}
