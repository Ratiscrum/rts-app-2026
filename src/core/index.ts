import { aleatoire, choisir, deriver, melanger, nouvelleGraine } from '../aleatoire';
import { SOUVENIRS_POUR_INAUGURER } from '../contracts';
import type {
  EtatPartie,
  EtatVisuel,
  Etiquette,
  Id,
  JeuDeDonnees,
  LireInvitation,
  NouvellePartie,
  Oeuvre,
  Partie,
  Plan,
  ReprendrePartie,
  ResultatLien,
  Retrouve,
  Salle,
} from '../contracts';
import { clePaire } from '../data/validation';
import { nouveauPlan } from '../plan';
import { choisirContenu, fantomes as fantomesPresents } from './contenu';
import type { EtatContenu } from './contenu';
import { indexer } from './donnees';
import { decoderTexte, encoderTexte } from './invitation';
import { rediger } from './plaque';

/** Longueur maximale du nom d'un musée, en caractères. */
export const LONGUEUR_NOM = 40;
export const NOM_PAR_DEFAUT = 'Le musée des souvenirs';
const VERSION_INVITATION = 1;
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
  const enCours = nouveauPlan(donnees.hall);
  const plan: Plan = enCours.plan;
  /** Œuvre → salle où elle est posée. */
  const placement = new Map<Id, string>();
  const retrouves: Retrouve[] = [];
  const retrouvesSet = new Set<Id>();
  const carnet: Id[] = [];
  const carnetSet = new Set<Id>();
  const revelations: Record<Id, number> = {};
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
  function retrouver(souvenir: Id, depuis: string): void {
    const n = plan.salles.length;
    const salleDepart = plan.salles.some((s) => s.id === depuis) ? depuis : 'hall';
    retrouves.push({ souvenir, depuis: salleDepart });
    retrouvesSet.add(souvenir);
    const rng = aleatoire(deriver(graine, 'salle', n));
    const contenu = choisirContenu(etatContenu(), souvenir, rng);
    const salle = enCours.emboiter({ souvenir, depuis: salleDepart, oeuvres: contenu, aleatoire: rng });
    placer(salle);
  }

  // Rejoue l'historique : même graine, mêmes souvenirs dans le même ordre, même plan.
  for (const r of depart.retrouves) {
    if (index.parId.get(r.souvenir)?.nature === 'souvenir' && !retrouvesSet.has(r.souvenir)) retrouver(r.souvenir, r.depuis);
  }
  for (const id of donnees.hall.reussites) ajouterAuCarnet(id);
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

  function indice(a: Oeuvre, b: Oeuvre): ResultatLien {
    const candidats = fantomesDuPlan();
    if (!candidats.length) return { genre: 'refuse', raison: 'musee-complet' };
    const etiquettesDuLien = new Set([...a.etiquettes, ...b.etiquettes]);
    const score = (id: Id): number => {
      const ingredient = (index.parSouvenir.get(id) ?? []).some((r) => [r.a, r.b].includes(a.id) || [r.a, r.b].includes(b.id));
      return (ingredient ? 10 : 0) + oeuvre(id).etiquettes.filter((e) => etiquettesDuLien.has(e)).length;
    };
    const scores = candidats.map((id) => ({ id, score: score(id) }));
    const max = Math.max(...scores.map((s) => s.score));
    const egaux = scores.filter((s) => s.score === max).map((s) => s.id);
    const fantome = choisir(aleatoire(deriver(graine, 'indice', clePaire(a.id, b.id))), egaux);

    const ordre = ordreRevelation(fantome);
    const dejaRevele = revelations[fantome] ?? 0;
    let mot: string | null = null;
    if (dejaRevele < ordre.length) {
      revelations[fantome] = dejaRevele + 1;
      mot = motsDuCartel(oeuvre(fantome).cartel)[ordre[dejaRevele] as number] ?? null;
    }
    const parIdEtiquette = new Map(donnees.etiquettes.map((e) => [e.id, e] as const));
    const etiquettesCommunes = oeuvre(fantome)
      .etiquettes.filter((e) => etiquettesDuLien.has(e))
      .map((e) => parIdEtiquette.get(e))
      .filter((e): e is Etiquette => e !== undefined);
    return { genre: 'indice', fantome, salle: placement.get(fantome) as string, mot, etiquettesCommunes, proche: max >= 10 };
  }

  const partie: Partie = {
    donnees,

    etat: () => ({
      version: 1,
      graine,
      retrouves: retrouves.map((r) => ({ ...r })),
      carnet: [...carnet],
      revelations: { ...revelations },
      nom,
      duree,
    }),

    plan: () => plan,

    oeuvre,

    etatVisuel,

    decouvrir(id) {
      if (etatVisuel(id) !== 'ombre') return false;
      ajouterAuCarnet(id);
      return true;
    },

    lier(a, b, depuisSalle) {
      if (a === b) return { genre: 'refuse', raison: 'meme-oeuvre' };
      if (!carnetSet.has(a) || !carnetSet.has(b)) return { genre: 'refuse', raison: 'hors-carnet' };
      const recette = index.parPaire.get(clePaire(a, b));
      if (recette) {
        if (retrouvesSet.has(recette.donne)) return { genre: 'deja-retrouve', souvenir: recette.donne };
        retrouver(recette.donne, depuisSalle);
        ajouterAuCarnet(recette.donne);
        return { genre: 'retrouve', souvenir: recette.donne, nouvelleSalle: plan.salles[plan.salles.length - 1] as Salle };
      }
      return indice(oeuvre(a), oeuvre(b));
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
      return encoderInvitation(graine, retrouves, nom, duree);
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

function encoderInvitation(graine: number, retrouves: Retrouve[], nom: string, duree: number): string {
  const json = JSON.stringify({ v: VERSION_INVITATION, g: graine, r: retrouves.map((r) => [r.souvenir, r.depuis]), n: nom, d: Math.round(duree) });
  return `invitation=${encoderTexte(json)}`;
}

export const nouvellePartie: NouvellePartie = (donnees, graine) =>
  creerPartie(donnees, { version: 1, graine: graine ?? nouvelleGraine(), retrouves: [], carnet: [], revelations: {}, nom: null, duree: 0 });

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
  const { v, g, r, n, d } = brut as Record<string, unknown>;
  if (v !== VERSION_INVITATION) return null;
  if (typeof g !== 'number' || !Number.isInteger(g) || g < 0 || g > 0xffffffff) return null;
  if (typeof n !== 'string' || !Array.isArray(r)) return null;

  const parId = new Map(donnees.oeuvres.map((o) => [o.id, o] as const));
  const retrouves: Retrouve[] = [];
  for (const [i, entree] of r.entries()) {
    if (!Array.isArray(entree) || entree.length !== 2) return null;
    const [souvenir, depuis] = entree as unknown[];
    if (typeof souvenir !== 'string' || typeof depuis !== 'string') return null;
    if (parId.get(souvenir)?.nature !== 'souvenir' || retrouves.some((x) => x.souvenir === souvenir)) return null;
    // Avant le i-ème souvenir, le musée compte le hall et les salles s1 … si.
    const numero = /^s([1-9]\d*)$/.exec(depuis)?.[1];
    if (depuis !== 'hall' && !(numero !== undefined && Number(numero) <= i)) return null;
    retrouves.push({ souvenir, depuis });
  }

  // Durée facultative : une valeur illisible vaut 0 sans rendre l'invitation invalide.
  const duree = Math.floor(normaliserDuree(d));
  const visite = creerPartie(donnees, { version: 1, graine: g, retrouves, carnet: [], revelations: {}, nom: n, duree });
  const retrouvesSet = new Set(retrouves.map((x) => x.souvenir));
  const carnet = visite
    .plan()
    .salles.flatMap((s) => s.socles.map((socle) => socle.oeuvre))
    .filter((id) => parId.get(id)?.nature === 'reussite' || retrouvesSet.has(id));
  return { version: 1, graine: g, retrouves, carnet, revelations: {}, nom: normaliserNom(n), duree };
};
