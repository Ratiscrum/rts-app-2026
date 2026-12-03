import { choisir } from '../aleatoire';
import type { Aleatoire } from '../aleatoire';

const NBSP = ' ';

const LETTRES = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf', 'vingt'];

/** « trois souvenirs », « deux salles » : en lettres jusqu'à vingt, en chiffres au-delà. */
function compter(n: number, singulier: string, pluriel: string): string {
  return `${n <= 20 ? LETTRES[n] : n} ${n > 1 ? pluriel : singulier}`;
}

const majuscule = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** Les titres sont cités entre guillemets : certains sont des phrases (« Les coraux refleurissent »). */
const cite = (s: string): string => `«${NBSP}${s}${NBSP}»`;

export interface FaitsPlaque {
  nom: string;
  /** Titres des souvenirs retrouvés, dans l'ordre. */
  souvenirs: string[];
  salles: number;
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

  let corps: string[];
  let parcours: string[];
  if (n === 0) {
    corps = ['Son hall attend encore son premier souvenir.', `Aucun souvenir n’y a encore été retrouvé${NBSP}: tout reste à rebâtir.`];
    parcours = [];
  } else if (n === 1) {
    corps = ['Un premier souvenir de l’avenir y a été arraché à l’oubli.', 'On y a retrouvé un premier souvenir venu de 2046.'];
    parcours = [`Tout a commencé par ${premier}.`, `Le premier souvenir retrouvé${NBSP}: ${premier}.`];
  } else {
    corps = [
      `${majuscule(souvenirs)} de l’avenir y ont été arrachés à l’oubli, répartis en ${salles}.`,
      `On y a retrouvé ${souvenirs} venus de 2046, exposés dans ${salles} bâties au fil des découvertes.`,
      `Ses ${salles} gardent ${souvenirs} d’un avenir qui reste à écrire.`,
    ];
    parcours = [
      `Tout a commencé par ${premier}${NBSP}; la visite s’achève aujourd’hui sur ${dernier}.`,
      `Le premier souvenir retrouvé fut ${premier}, le plus récent ${dernier}.`,
      `De ${premier} à ${dernier}, chaque salle raconte une avancée que nous pouvons encore bâtir.`,
    ];
  }

  const clotures = [
    `Entrez${NBSP}: l’avenir se souvient de vous.`,
    'Bonne visite, et que ces souvenirs inspirent vos propres réussites.',
    `Prenez votre temps${NBSP}: ici, chaque œuvre attend qu’on la relie à une autre.`,
  ];

  return [ouvertures, corps, parcours, clotures]
    .filter((groupe) => groupe.length)
    .map((groupe) => choisir(rng, groupe))
    .join(' ');
}
