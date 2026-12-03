/**
 * Données et plan d'exemple, autonomes et conformes au contrat, pour développer la scène et
 * l'interface sans attendre le cœur du jeu. Moment représenté : le traducteur universel vient
 * d'être retrouvé depuis le hall et a fait naître la salle s1.
 */
import { HAUTEUR_YEUX } from '../contracts';
import type { EtatPartie, EtatVisuel, Id, JeuDeDonnees, Oeuvre, Plan, PointDeVue, Salle, Socle } from '../contracts';

export const DONNEES_EXEMPLE: JeuDeDonnees = {
  etiquettes: [
    { id: 'communication', libelle: 'communication' },
    { id: 'information', libelle: 'information' },
    { id: 'accessibilite', libelle: 'accessibilité' },
    { id: 'intelligence', libelle: 'intelligence' },
    { id: 'langage', libelle: 'langage' },
    { id: 'energie', libelle: 'énergie' },
    { id: 'soleil', libelle: 'soleil' },
    { id: 'climat', libelle: 'climat' },
    { id: 'cooperation', libelle: 'coopération' },
    { id: 'eau', libelle: 'eau' },
  ],
  oeuvres: [
    { id: 'smartphone', nature: 'reussite', titre: 'Le smartphone tactile', annee: 2007, emoji: '📱', etiquettes: ['communication', 'information', 'accessibilite'], cartel: 'Un ordinateur dans la poche, piloté du bout des doigts : l’accès au savoir change pour des milliards de personnes.', sources: ['https://fr.wikipedia.org/wiki/IPhone'] },
    { id: 'ia-generative', nature: 'reussite', titre: 'L’IA générative grand public', annee: 2022, emoji: '🤖', etiquettes: ['intelligence', 'langage', 'information'], cartel: 'Des modèles de langage ouverts à tous écrivent, traduisent et expliquent : l’intelligence artificielle entre dans la vie quotidienne.', sources: ['https://fr.wikipedia.org/wiki/ChatGPT'] },
    { id: 'solaire-bon-marche', nature: 'reussite', titre: 'Le solaire bon marché', annee: 2020, emoji: '☀️', etiquettes: ['energie', 'soleil', 'climat'], cartel: 'Selon l’Agence internationale de l’énergie, le solaire offre désormais l’électricité la moins chère de l’histoire dans de nombreux pays.', sources: ['https://www.iea.org/reports/world-energy-outlook-2020'] },
    { id: 'accord-de-paris', nature: 'reussite', titre: 'L’Accord de Paris', annee: 2015, emoji: '🌍', etiquettes: ['climat', 'cooperation'], cartel: 'Presque tous les pays du monde s’engagent ensemble à limiter le réchauffement climatique bien en dessous de 2 °C.', sources: ['https://unfccc.int/process-and-meetings/the-paris-agreement'] },
    { id: 'traducteur-universel', nature: 'souvenir', titre: 'Le traducteur universel', annee: 2029, emoji: '🤟', etiquettes: ['langage', 'communication', 'accessibilite'], cartel: 'Des lunettes traduisent en direct toutes les langues, langues des signes comprises : plus personne n’est exclu d’une conversation.', recit: 'Je me souviens d’une grand-mère qui parlait en langue des signes avec son petit-fils à l’autre bout du monde. Les lunettes traduisaient tout, et personne ne restait à l’écart.' },
    { id: 'eau-douce-pour-tous', nature: 'souvenir', titre: 'L’eau douce pour tous', annee: 2036, emoji: '💧', etiquettes: ['eau', 'soleil', 'cooperation'], cartel: 'Des dessalinisateurs solaires de la taille d’un frigo donnent de l’eau potable à chaque village côtier.', recit: 'Je me souviens d’un village au bord de la mer où plus personne ne marchait des heures pour aller chercher de l’eau. Une petite machine au soleil suffisait.' },
  ],
  recettes: [
    { a: 'smartphone', b: 'ia-generative', donne: 'traducteur-universel' },
    { a: 'solaire-bon-marche', b: 'accord-de-paris', donne: 'eau-douce-pour-tous' },
  ],
  hall: { reussites: ['smartphone', 'ia-generative', 'solaire-bon-marche'], fantome: 'traducteur-universel' },
};

function pointDeVueSocle(salle: string, index: number, socle: Socle): PointDeVue {
  const [x, , z] = socle.position;
  return {
    id: `${salle}:socle:${index}`,
    salle,
    position: [x + Math.sin(socle.orientation) * 1.8, HAUTEUR_YEUX, z + Math.cos(socle.orientation) * 1.8],
    regard: [x, 1.1, z],
    socle: socle.id,
  };
}

const soclesHall: Socle[] = [
  { id: 'hall:0', position: [2.5, 0, 6], orientation: Math.PI / 2, oeuvre: 'smartphone', role: 'reussite' },
  { id: 'hall:1', position: [6, 0, 2.5], orientation: 0, oeuvre: 'ia-generative', role: 'reussite' },
  { id: 'hall:2', position: [9.5, 0, 6], orientation: -Math.PI / 2, oeuvre: 'solaire-bon-marche', role: 'reussite' },
  { id: 'hall:3', position: [6, 0, 9.5], orientation: Math.PI, oeuvre: 'traducteur-universel', role: 'fantome' },
];

const soclesS1: Socle[] = [
  { id: 's1:0', position: [18, 0, 6], orientation: -Math.PI / 2, oeuvre: 'eau-douce-pour-tous', role: 'fantome' },
  { id: 's1:1', position: [21, 0, 9], orientation: -Math.PI / 2, oeuvre: 'accord-de-paris', role: 'reussite' },
];

const hall: Salle = {
  id: 'hall',
  type: 'hall',
  forme: 'rect',
  nom: 'Hall d’entrée',
  souvenir: null,
  parent: null,
  cellules: [{ x: 0, z: 0 }, { x: 1, z: 0 }, { x: 0, z: 1 }, { x: 1, z: 1 }],
  ouvertures: [{ cellule: { x: 1, z: 0 }, direction: 'e', versSalle: 's1' }],
  socles: soclesHall,
  pointsDeVue: [
    { id: 'hall:centre', salle: 'hall', position: [6, HAUTEUR_YEUX, 7], regard: [6, HAUTEUR_YEUX, 0] },
    ...soclesHall.map((s, i) => pointDeVueSocle('hall', i, s)),
    { id: 'hall:porte:s1', salle: 'hall', position: [10.5, HAUTEUR_YEUX, 3], regard: [14, HAUTEUR_YEUX, 3], versSalle: 's1' },
  ],
};

const s1: Salle = {
  id: 's1',
  type: 'rotonde',
  forme: 'rotonde',
  nom: 'Salle 1',
  souvenir: 'traducteur-universel',
  parent: 'hall',
  cellules: [{ x: 2, z: 0 }, { x: 3, z: 0 }, { x: 2, z: 1 }, { x: 3, z: 1 }],
  ouvertures: [{ cellule: { x: 2, z: 0 }, direction: 'o', versSalle: 'hall' }],
  socles: soclesS1,
  pointsDeVue: [
    { id: 's1:centre', salle: 's1', position: [17, HAUTEUR_YEUX, 6], regard: [24, HAUTEUR_YEUX, 6] },
    ...soclesS1.map((s, i) => pointDeVueSocle('s1', i, s)),
    { id: 's1:porte:hall', salle: 's1', position: [13.5, HAUTEUR_YEUX, 3], regard: [10, HAUTEUR_YEUX, 3], versSalle: 'hall' },
  ],
};

export const PLAN_EXEMPLE: Plan = { salles: [hall, s1] };

export const ETAT_EXEMPLE: EtatPartie = {
  version: 1,
  graine: 42,
  retrouves: [{ souvenir: 'traducteur-universel', depuis: 'hall' }],
  carnet: ['smartphone', 'ia-generative', 'solaire-bon-marche', 'traducteur-universel'],
  revelations: { 'eau-douce-pour-tous': 3 },
  nom: null,
  duree: 95,
  indices: { 'eau-douce-pour-tous': 2 },
};

export function oeuvreExemple(id: Id): Oeuvre {
  const o = DONNEES_EXEMPLE.oeuvres.find((x) => x.id === id);
  if (!o) throw new Error(`Œuvre d’exemple inconnue : ${id}`);
  return o;
}

export function etatVisuelExemple(id: Id): EtatVisuel | null {
  if (ETAT_EXEMPLE.carnet.includes(id)) return 'trouvee';
  if (id === 'eau-douce-pour-tous') return 'fantome';
  if (id === 'accord-de-paris') return 'ombre';
  return null;
}

/** Cartel d'un fantôme vu mot à mot : les mots de 3 lettres ou moins, plus `revelations` mots, sont visibles. */
export function motsVisiblesExemple(id: Id): (string | null)[] {
  const mots = oeuvreExemple(id).cartel.split(' ');
  if (etatVisuelExemple(id) !== 'fantome') return mots;
  let reste = ETAT_EXEMPLE.revelations[id] ?? 0;
  return mots.map((m) => {
    if (m.length <= 3) return m;
    if (reste > 0) {
      reste--;
      return m;
    }
    return null;
  });
}
