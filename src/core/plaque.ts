import { choisir } from '../aleatoire';
import type { Aleatoire } from '../aleatoire';

/** Espace insécable : avant « : » et dans les durées. */
const NBSP = '\u00a0';
/** Espace fine insécable : avant « ; ? ! » et à l'intérieur des guillemets. */
const FINE = '\u202f';

const LETTRES = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf', 'vingt'];

/** « trois souvenirs », « deux salles » : en lettres jusqu'à vingt, en chiffres au-delà. */
function compter(n: number, singulier: string, pluriel: string): string {
  return `${n <= 20 ? LETTRES[n] : n} ${n > 1 ? pluriel : singulier}`;
}

const majuscule = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** « 42 s », « 7 min 12 s », « 1 h 5 min », sans coupure possible : secondes arrondies, sans les secondes au-delà d'une heure. */
export function formaterDuree(secondes: number): string {
  const total = Math.round(secondes);
  const h = Math.floor(total / 3600);
  const min = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const parties = h > 0 ? [h && `${h}${NBSP}h`, min && `${min}${NBSP}min`] : [min && `${min}${NBSP}min`, s && `${s}${NBSP}s`];
  return parties.filter(Boolean).join(NBSP) || `0${NBSP}s`;
}

/** Les titres sont cités entre guillemets : certains sont des phrases (« Les coraux refleurissent »). */
const cite = (s: string): string => `«${FINE}${s}${FINE}»`;

export interface FaitsPlaque {
  nom: string;
  /** Titres des souvenirs retrouvés, dans l'ordre. */
  souvenirs: string[];
  salles: number;
  /** Temps de visite, en secondes. */
  duree: number;
}

/** Texte de la plaque d'entrée : une phrase tirée de chaque groupe de modèles. */
export function rediger(f: FaitsPlaque, rng: Aleatoire): string {
  const nom = cite(f.nom);
  const n = f.souvenirs.length;
  const souvenirs = compter(n, 'souvenir', 'souvenirs');
  const salles = compter(f.salles, 'salle', 'salles');
  const premier = cite(f.souvenirs[0] ?? '');
  const dernier = cite(f.souvenirs[n - 1] ?? '');

  const ouvertures = [`${nom} ouvre ses portes.`, `Bienvenue dans ${nom}.`, `Vous entrez dans ${nom}.`];

  const temps = formaterDuree(f.duree);
  let corps: string[];
  let parcours: string[];
  let visite: string[] = [];
  if (n === 0) {
    corps = ['Son hall attend encore son premier souvenir.', `Aucun souvenir n’y a encore été retrouvé${NBSP}: tout reste à bâtir.`];
    parcours = [];
  } else if (n === 1) {
    corps = ['Un premier souvenir y a déjà trouvé sa place.', 'On y a retrouvé un premier souvenir venu de 2046.'];
    parcours = [`Tout a commencé par ${premier}.`, `Le premier souvenir retrouvé${NBSP}: ${premier}.`];
    visite = [`Il est apparu après ${temps} de visite.`, `Il a fallu ${temps} de visite pour le retrouver.`];
  } else {
    corps = [
      `${majuscule(souvenirs)} y ont trouvé leur place, répartis en ${salles}.`,
      `On y a retrouvé ${souvenirs} venus de 2046, exposés dans ${salles} bâties au fil des découvertes.`,
      `Ses ${salles} exposent ${souvenirs}, retrouvés lien après lien.`,
    ];
    parcours = [
      `Tout a commencé par ${premier}${FINE}; la visite s’achève aujourd’hui sur ${dernier}.`,
      `Le premier souvenir retrouvé fut ${premier}, le plus récent ${dernier}.`,
      `De ${premier} à ${dernier}, chaque salle raconte une avancée que nous pouvons encore bâtir.`,
    ];
    visite = [
      `Ce musée a été bâti en ${temps} de visite.`,
      `Il a fallu ${temps} de visite pour le bâtir.`,
      `Sa construction a demandé ${temps} de visite.`,
    ];
  }
  // Une durée qui s'arrondit à zéro n'est pas mentionnée.
  if (Math.round(f.duree) === 0) visite = [];

  const clotures = [
    `Entrez${NBSP}: l’avenir se souvient de vous.`,
    `Chaque œuvre ici en appelle une autre${NBSP}: à vous de les relier.`,
    `Prenez votre temps${NBSP}: ici, chaque œuvre attend qu’on la relie à une autre.`,
  ];

  return [ouvertures, corps, visite, parcours, clotures]
    .filter((groupe) => groupe.length)
    .map((groupe) => choisir(rng, groupe))
    .join(' ');
}
