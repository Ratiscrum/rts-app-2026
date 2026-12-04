import { aleatoire, choisir, deriver, melanger, nouvelleGraine } from '../aleatoire';
import type { Aleatoire } from '../aleatoire';
import { SOUVENIRS_POUR_INAUGURER } from '../contracts';
import type {
  EtatPartie,
  EtatVisuel,
  Etiquette,
  Hall,
  Id,
  JeuDeDonnees,
  LireInvitation,
  NouvellePartie,
  Oeuvre,
  Partie,
  Piste,
  Plan,
  Recette,
  ReprendrePartie,
  ResultatLien,
  Retrouve,
  Salle,
} from '../contracts';
import { clePaire } from '../data/validation';
import { nouveauPlan } from '../plan';
import { acces, choisirContenu, estDisponible, fantomes as fantomesPresents } from './contenu';
import type { EtatContenu } from './contenu';
import { indexer } from './donnees';
import type { Index } from './donnees';
import { hallValide, tirerHall } from './hall';
import { decoderTexte, encoderTexte } from './invitation';
import { rediger } from './plaque';

/** Longueur maximale du nom d'un musée, en caractères. */
export const LONGUEUR_NOM = 40;
export const NOM_PAR_DEFAUT = 'Musée sans nom';
const VERSION_INVITATION = 1;
/** Mots du cartel d'un fantôme révélés par chaque indice. */
export const MOTS_PAR_INDICE = 2;
/** Au-delà (plus de 11 jours), une durée est tenue pour absurde. */
export const DUREE_MAX = 1_000_000;

/** Durée en secondes lue d'une sauvegarde ou d'une invitation : 0 si absente, négative, non finie ou absurde. */
export function normaliserDuree(duree: unknown): number {
  return typeof duree === 'number' && Number.isFinite(duree) && duree >= 0 && duree <= DUREE_MAX ? duree : 0;
}

/** Mots d'un cartel : découpé sur les espaces. */
export function motsDuCartel(cartel: string): string[] {
  return cartel.split(' ');
}

/** Un mot de 3 caractères ou moins reste visible sur le cartel d'un fantôme. */
function motCourt(mot: string): boolean {
  return [...mot].length <= 3;
}

/** Nom du musée : espaces resserrés, 40 caractères au plus, nom par défaut s'il est vide. */
export function normaliserNom(nom: string): string {
  const propre = [...nom.replace(/\s+/gu, ' ').trim()].slice(0, LONGUEUR_NOM).join('').trim();
  return propre || NOM_PAR_DEFAUT;
}

function creerPartie(donnees: JeuDeDonnees, depart: EtatPartie): Partie {
  const index = indexer(donnees);
  const graine = depart.graine >>> 0;
  // Sauvegarde ancienne : le hall du jeu de données, avec le même plan qu'avant.
  if (depart.hall !== undefined && !hallValide(donnees, depart.hall)) throw new Error('Sauvegarde : hall invalide');
  const hall: Hall = depart.hall ?? donnees.hall;
  const enCours = nouveauPlan(hall);
  const plan: Plan = enCours.plan;
  /** Œuvre → salle où elle est posée. */
  const placement = new Map<Id, string>();
  const retrouves: Retrouve[] = [];
  const retrouvesSet = new Set<Id>();
  const carnet: Id[] = [];
  const carnetSet = new Set<Id>();
  const revelations: Record<Id, number> = {};
  const indices: Record<Id, number> = {};
  /** Paires essayées sans recette, dans l'ordre ; `essaisSet` contient leurs clés non ordonnées. */
  const essais: [Id, Id][] = [];
  const essaisSet = new Set<string>();
  const parIdEtiquette = new Map(donnees.etiquettes.map((e) => [e.id, e] as const));
  const etiquette = (id: string): Etiquette | undefined => parIdEtiquette.get(id);
  let nom: string | null = typeof depart.nom === 'string' ? normaliserNom(depart.nom) : null;
  let duree = normaliserDuree(depart.duree);
  const ordres = new Map<Id, number[]>();

  const oeuvre = (id: Id): Oeuvre => {
    const o = index.parId.get(id);
    if (!o) throw new Error(`Œuvre inconnue : ${id}`);
    return o;
  };
  const placer = (salle: Salle): void => {
    for (const s of salle.socles) placement.set(s.oeuvre, salle.id);
  };
  placer(plan.salles[0] as Salle);

  const etatContenu = (): EtatContenu => ({ index, placees: new Set(placement.keys()), retrouves: retrouvesSet });

  const ajouterAuCarnet = (id: Id): void => {
    if (carnetSet.has(id)) return;
    carnetSet.add(id);
    carnet.push(id);
  };

  /** Le souvenir est retrouvé depuis `depuis` : une salle naît. */
  function retrouver(souvenir: Id, depuis: string, paire: [Id, Id] | undefined): void {
    const n = plan.salles.length;
    const salleDepart = plan.salles.some((s) => s.id === depuis) ? depuis : 'hall';
    retrouves.push(paire ? { souvenir, depuis: salleDepart, paire: [...paire] } : { souvenir, depuis: salleDepart });
    retrouvesSet.add(souvenir);
    const rng = aleatoire(deriver(graine, 'salle', n));
    const contenu = choisirContenu(etatContenu(), souvenir, rng);
    const salle = enCours.emboiter({ souvenir, depuis: salleDepart, oeuvres: contenu, aleatoire: rng });
    placer(salle);
  }

  // Rejoue l'historique : même graine, mêmes souvenirs dans le même ordre, même plan.
  for (const r of depart.retrouves) {
    if (index.parId.get(r.souvenir)?.nature !== 'souvenir' || retrouvesSet.has(r.souvenir)) continue;
    // Paire absente des parties anciennes ; une paire qui ne fait pas retrouver ce souvenir est ignorée.
    retrouver(r.souvenir, r.depuis, paireDe(index, r.souvenir, r.paire) ?? undefined);
  }
  for (const e of depart.essais ?? []) {
    if (!Array.isArray(e) || e.length !== 2) continue;
    const [a, b] = e;
    if (typeof a !== 'string' || typeof b !== 'string' || a === b || !index.parId.has(a) || !index.parId.has(b)) continue;
    const cle = clePaire(a, b);
    if (index.parPaire.has(cle) || essaisSet.has(cle)) continue;
    essaisSet.add(cle);
    essais.push([a, b]);
  }
  for (const id of hall.reussites) ajouterAuCarnet(id);
  for (const id of depart.carnet) {
    if (retrouvesSet.has(id) || (index.parId.get(id)?.nature === 'reussite' && placement.has(id))) ajouterAuCarnet(id);
  }
  for (const r of retrouves) ajouterAuCarnet(r.souvenir);

  function ordreRevelation(id: Id): number[] {
    let ordre = ordres.get(id);
    if (!ordre) {
      const longs = motsDuCartel(oeuvre(id).cartel)
        .map((m, i) => (motCourt(m) ? -1 : i))
        .filter((i) => i >= 0);
      ordre = melanger(aleatoire(deriver(graine, 'cartel', id)), longs);
      ordres.set(id, ordre);
    }
    return ordre;
  }

  for (const [id, k] of Object.entries(depart.revelations)) {
    if (index.parId.get(id)?.nature !== 'souvenir' || !Number.isInteger(k) || k <= 0) continue;
    revelations[id] = Math.min(k, ordreRevelation(id).length);
  }
  // Absent des sauvegardes anciennes.
  for (const [id, k] of Object.entries(depart.indices ?? {})) {
    if (index.parId.get(id)?.nature === 'souvenir' && Number.isInteger(k) && k > 0) indices[id] = k;
  }

  function etatVisuel(id: Id): EtatVisuel | null {
    if (!placement.has(id)) return null;
    if (carnetSet.has(id)) return 'trouvee';
    return index.parId.get(id)?.nature === 'souvenir' ? 'fantome' : 'ombre';
  }

  /** Fantômes présents, dans l'ordre du plan. */
  function fantomesDuPlan(): Id[] {
    const presents = new Set(fantomesPresents(etatContenu()));
    return plan.salles.flatMap((s) => s.socles.map((socle) => socle.oeuvre)).filter((id) => presents.has(id));
  }

  /**
   * Indice d'un lien sans recette. Le fantôme désigné est choisi d'abord parmi ceux qu'on peut retrouver tout
   * de suite, puis au score de la SPEC (10 si a ou b sert à une de ses recettes, plus les étiquettes communes).
   * La piste mène à une œuvre placée qui complète une de ses recettes faisables.
   */
  function indice(a: Oeuvre, b: Oeuvre): ResultatLien {
    const presents = fantomesDuPlan();
    if (!presents.length) return { genre: 'refuse', raison: 'musee-complet' };
    const contexte = etatContenu();
    const faisables = presents.filter((id) => acces(contexte, id).cout === 0);
    const candidats = faisables.length ? faisables : presents;
    const lien = [a.id, b.id];
    const etiquettesDuLien = new Set([...a.etiquettes, ...b.etiquettes]);
    const sertA = (id: Id): boolean => (index.parSouvenir.get(id) ?? []).some((r) => lien.includes(r.a) || lien.includes(r.b));
    const score = (id: Id): number => (sertA(id) ? 10 : 0) + oeuvre(id).etiquettes.filter((e) => etiquettesDuLien.has(e)).length;
    const scores = candidats.map((id) => ({ id, score: score(id) }));
    const max = Math.max(...scores.map((s) => s.score));
    const egaux = scores.filter((s) => s.score === max).map((s) => s.id);
    const cle = clePaire(a.id, b.id);
    const fantome = choisir(aleatoire(deriver(graine, 'indice', cle)), egaux);

    // Deux mots de plus se révèlent ; `mot` est le premier des deux.
    const ordre = ordreRevelation(fantome);
    const dejaRevele = revelations[fantome] ?? 0;
    const nouveaux = ordre.slice(dejaRevele, dejaRevele + MOTS_PAR_INDICE);
    if (nouveaux.length) revelations[fantome] = dejaRevele + nouveaux.length;
    const mot = nouveaux.length ? (motsDuCartel(oeuvre(fantome).cartel)[nouveaux[0] as number] ?? null) : null;

    const nombre = (indices[fantome] ?? 0) + 1;
    indices[fantome] = nombre;
    const etiquettesCommunes = oeuvre(fantome)
      .etiquettes.filter((e) => etiquettesDuLien.has(e))
      .map(etiquette)
      .filter((e): e is Etiquette => e !== undefined);
    return {
      genre: 'indice',
      fantome,
      salle: placement.get(fantome) as string,
      mot,
      etiquettesCommunes,
      proche: max >= 10,
      piste: piste(fantome, lien, aleatoire(deriver(graine, 'piste', cle)), Math.min(nombre, 3) as 1 | 2 | 3),
    };
  }

  /**
   * Piste vers une œuvre qui complète une recette du fantôme, de préférence une recette qui contient a ou b.
   * `versOmbre` : de préférence une œuvre encore dans l'ombre (le joueur bloqué ne l'a pas encore vue).
   */
  function piste(fantome: Id, lien: Id[], rng: Aleatoire, precision: 1 | 2 | 3, versOmbre = false): Piste {
    const contexte = etatContenu();
    const recettes = index.parSouvenir.get(fantome) ?? [];
    // Repli (le non-blocage le rend inutile) : des recettes aux ingrédients placés, puis toutes.
    const utilisables = [
      recettes.filter((r) => estDisponible(contexte, r.a) && estDisponible(contexte, r.b)),
      recettes.filter((r) => placement.has(r.a) && placement.has(r.b)),
      recettes,
    ].find((liste) => liste.length) as Recette[];
    const dansOmbre = (id: Id): boolean => etatVisuel(id) === 'ombre';
    const preferees = utilisables.filter((r) => (versOmbre ? dansOmbre(r.a) || dansOmbre(r.b) : lien.includes(r.a) || lien.includes(r.b)));
    const recette = choisir(rng, preferees.length ? preferees : utilisables);
    const garder = lien.includes(recette.a) ? recette.a : lien.includes(recette.b) ? recette.b : null;
    const ingredients = [recette.a, recette.b];
    const eteints = ingredients.filter(dansOmbre);
    const manquante =
      garder !== null ? (garder === recette.a ? recette.b : recette.a) : choisir(rng, versOmbre && eteints.length ? eteints : ingredients);
    const etiquettes = oeuvre(manquante).etiquettes;
    const partagees = etiquettes.filter((e) => oeuvre(fantome).etiquettes.includes(e));
    const id = choisir(rng, partagees.length ? partagees : etiquettes);
    return {
      oeuvre: manquante,
      salle: placement.get(manquante) ?? (placement.get(fantome) as string),
      etiquette: etiquette(id) ?? { id, libelle: id },
      precision,
      eteinte: etatVisuel(manquante) === 'ombre',
      garder,
    };
  }

  const partie: Partie = {
    donnees,

    etat: () => ({
      version: 1,
      graine,
      retrouves: retrouves.map((r) => (r.paire ? { ...r, paire: [...r.paire] } : { ...r })),
      carnet: [...carnet],
      revelations: { ...revelations },
      indices: { ...indices },
      essais: essais.map(([a, b]) => [a, b]),
      nom,
      duree,
      hall: { reussites: [...hall.reussites], fantome: hall.fantome },
    }),

    plan: () => plan,

    oeuvre,

    etatVisuel,

    decouvrir(id) {
      if (etatVisuel(id) !== 'ombre') return false;
      ajouterAuCarnet(id);
      return true;
    },

    lier(a, b) {
      if (a === b) return { genre: 'refuse', raison: 'meme-oeuvre' };
      if (!carnetSet.has(a) || !carnetSet.has(b)) return { genre: 'refuse', raison: 'hors-carnet' };
      const recette = index.parPaire.get(clePaire(a, b));
      if (recette) {
        if (retrouvesSet.has(recette.donne)) return { genre: 'deja-retrouve', souvenir: recette.donne };
        retrouver(recette.donne, placement.get(recette.donne) ?? 'hall', [a, b]);
        ajouterAuCarnet(recette.donne);
        return { genre: 'retrouve', souvenir: recette.donne, nouvelleSalle: plan.salles[plan.salles.length - 1] as Salle };
      }
      const cle = clePaire(a, b);
      if (essaisSet.has(cle)) return { genre: 'refuse', raison: 'deja-essaye' };
      const resultat = indice(oeuvre(a), oeuvre(b));
      if (resultat.genre === 'indice') {
        essaisSet.add(cle);
        essais.push([a, b]);
      }
      return resultat;
    },

    lienPossible(avec) {
      const utilisable = (id: Id): boolean => {
        const etat = etatVisuel(id);
        return etat === 'trouvee' || etat === 'ombre';
      };
      if (avec !== null && !utilisable(avec)) return null;
      const recettes = donnees.recettes.filter(
        (r) =>
          etatVisuel(r.donne) === 'fantome' && utilisable(r.a) && utilisable(r.b) && (avec === null || r.a === avec || r.b === avec),
      );
      if (!recettes.length) return null;
      // D'abord les recettes dont les deux œuvres sont dans le carnet, puis celles qui n'en ont qu'une.
      const dansCarnet = (r: Recette): number => Number(carnetSet.has(r.a)) + Number(carnetSet.has(r.b));
      const max = Math.max(...recettes.map(dansCarnet));
      const recette = choisir(
        aleatoire(deriver(graine, 'lien-possible', retrouves.length, avec ?? '')),
        recettes.filter((r) => dansCarnet(r) === max),
      );
      if (avec === null) return [recette.a, recette.b];
      return [avec, recette.a === avec ? recette.b : recette.a];
    },

    dejaEssaye(a, b) {
      return essaisSet.has(clePaire(a, b));
    },

    motsVisibles(fantome) {
      const mots = motsDuCartel(oeuvre(fantome).cartel);
      if (oeuvre(fantome).nature !== 'souvenir' || retrouvesSet.has(fantome)) return mots;
      const reveles = new Set(ordreRevelation(fantome).slice(0, revelations[fantome] ?? 0));
      return mots.map((m, i) => (motCourt(m) || reveles.has(i) ? m : null));
    },

    peutInaugurer: () => retrouves.length >= SOUVENIRS_POUR_INAUGURER,

    inaugurer(nouveauNom) {
      if (!partie.peutInaugurer()) throw new Error(`Inauguration possible dès ${SOUVENIRS_POUR_INAUGURER} souvenirs retrouvés`);
      nom = normaliserNom(nouveauNom);
      return encoderInvitation(graine, hall, retrouves, nom, duree);
    },

    hall: () => ({ reussites: [...hall.reussites], fantome: hall.fantome }),

    invitation: () => (nom === null ? null : encoderInvitation(graine, hall, retrouves, nom, duree)),

    suggestion() {
      const presents = fantomesDuPlan();
      if (!presents.length) return null;
      const contexte = etatContenu();
      const faisables = presents.filter((id) => acces(contexte, id).cout === 0);
      const versOmbre = faisables.filter((id) =>
        (index.parSouvenir.get(id) ?? []).some(
          (r) => estDisponible(contexte, r.a) && estDisponible(contexte, r.b) && (etatVisuel(r.a) === 'ombre' || etatVisuel(r.b) === 'ombre'),
        ),
      );
      const candidats = versOmbre.length ? versOmbre : faisables.length ? faisables : presents;
      const rng = aleatoire(deriver(graine, 'suggestion', retrouves.length));
      return piste(choisir(rng, candidats), [], rng, 3, true);
    },

    plaque() {
      const faits = {
        nom: nom ?? NOM_PAR_DEFAUT,
        souvenirs: retrouves.map((r) => oeuvre(r.souvenir).titre),
        salles: plan.salles.length,
        duree,
      };
      return rediger(faits, aleatoire(deriver(graine, 'plaque', retrouves.length)));
    },

    compterTemps(secondes) {
      if (Number.isFinite(secondes) && secondes > 0) duree = Math.min(DUREE_MAX, duree + secondes);
    },
  };
  return partie;
}

/** La paire lue fait bien retrouver ce souvenir ; null sinon. */
function paireDe(index: Index, souvenir: Id, paire: unknown): [Id, Id] | null {
  if (!Array.isArray(paire) || paire.length !== 2) return null;
  const [a, b] = paire as unknown[];
  if (typeof a !== 'string' || typeof b !== 'string') return null;
  return index.parPaire.get(clePaire(a, b))?.donne === souvenir ? [a, b] : null;
}

function encoderInvitation(graine: number, hall: Hall, retrouves: Retrouve[], nom: string, duree: number): string {
  const h = [...hall.reussites, hall.fantome];
  const r = retrouves.map((x) => (x.paire ? [x.souvenir, x.depuis, ...x.paire] : [x.souvenir, x.depuis]));
  const json = JSON.stringify({ v: VERSION_INVITATION, g: graine, h, r, n: nom, d: Math.round(duree) });
  return `invitation=${encoderTexte(json)}`;
}

export const nouvellePartie: NouvellePartie = (donnees, graineDonnee) => {
  const graine = (graineDonnee ?? nouvelleGraine()) >>> 0;
  const hall = tirerHall(donnees, graine);
  return creerPartie(donnees, { version: 1, graine, retrouves: [], carnet: [], revelations: {}, indices: {}, essais: [], nom: null, duree: 0, hall });
};

export const reprendrePartie: ReprendrePartie = (donnees, etat) => creerPartie(donnees, etat);

export const lireInvitation: LireInvitation = (donnees, fragment) => {
  const code = /(?:^|[#&?])invitation=([^&]*)/.exec(fragment)?.[1];
  if (code === undefined) return null;
  const texte = decoderTexte(code);
  if (texte === null) return null;
  let brut: unknown;
  try {
    brut = JSON.parse(texte);
  } catch {
    return null;
  }
  if (typeof brut !== 'object' || brut === null) return null;
  const { v, g, r, n, d, h } = brut as Record<string, unknown>;
  if (v !== VERSION_INVITATION) return null;
  if (typeof g !== 'number' || !Number.isInteger(g) || g < 0 || g > 0xffffffff) return null;
  if (typeof n !== 'string' || !Array.isArray(r)) return null;
  // Hall facultatif (invitations anciennes : celui du jeu de données).
  let hall: Hall = donnees.hall;
  if (h !== undefined) {
    if (!Array.isArray(h) || h.length !== 4) return null;
    const lu = { reussites: h.slice(0, 3), fantome: h[3] };
    if (!hallValide(donnees, lu)) return null;
    hall = lu;
  }

  const parId = new Map(donnees.oeuvres.map((o) => [o.id, o] as const));
  const retrouves: Retrouve[] = [];
  const index = indexer(donnees);
  for (const [i, entree] of r.entries()) {
    // [souvenir, depuis] ou [souvenir, depuis, a, b] avec la paire reliée (absente des invitations anciennes).
    if (!Array.isArray(entree) || (entree.length !== 2 && entree.length !== 4)) return null;
    const [souvenir, depuis, a, b] = entree as unknown[];
    if (typeof souvenir !== 'string' || typeof depuis !== 'string') return null;
    if (parId.get(souvenir)?.nature !== 'souvenir' || retrouves.some((x) => x.souvenir === souvenir)) return null;
    // Avant le i-ème souvenir, le musée compte le hall et les salles s1 … si.
    const numero = /^s([1-9]\d*)$/.exec(depuis)?.[1];
    if (depuis !== 'hall' && !(numero !== undefined && Number(numero) <= i)) return null;
    if (entree.length === 2) retrouves.push({ souvenir, depuis });
    else {
      const paire = paireDe(index, souvenir, [a, b]);
      if (!paire) return null;
      retrouves.push({ souvenir, depuis, paire });
    }
  }

  // Durée facultative : une valeur illisible vaut 0 sans rendre l'invitation invalide.
  const duree = Math.floor(normaliserDuree(d));
  const visite = creerPartie(donnees, { version: 1, graine: g, retrouves, carnet: [], revelations: {}, indices: {}, nom: n, duree, hall });
  const retrouvesSet = new Set(retrouves.map((x) => x.souvenir));
  const carnet = visite
    .plan()
    .salles.flatMap((s) => s.socles.map((socle) => socle.oeuvre))
    .filter((id) => parId.get(id)?.nature === 'reussite' || retrouvesSet.has(id));
  return { version: 1, graine: g, retrouves, carnet, revelations: {}, indices: {}, essais: [], nom: normaliserNom(n), duree, hall };
};
