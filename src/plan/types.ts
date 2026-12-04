import { TAILLE_CELLULE } from '../contracts';
import type { Cellule, Direction } from '../contracts';

const T = TAILLE_CELLULE;
/** Distance entre un socle posé contre un mur et ce mur. */
const MUR = 1.6;

/** Porte possible d'un type de salle : milieu du bord `direction` de la cellule locale `cellule`. */
export interface PortePossible {
  cellule: Cellule;
  direction: Direction;
}

/** Emplacement de socle, en mètres dans le repère local ; (fx, fz) est le vecteur unitaire vers lequel l'œuvre fait face. */
export interface Emplacement {
  x: number;
  z: number;
  fx: number;
  fz: number;
}

/**
 * Forme architecturale d'une salle, décrite dans son repère local : cellules [0, largeur) × [0, profondeur),
 * origine au coin nord-ouest, x vers l'est, z vers le sud. Chaque côté a au moins une porte possible :
 * la salle la plus excentrée du musée peut donc toujours en accueillir une nouvelle.
 */
export interface TypeSalle {
  id: string;
  forme: 'rect' | 'rotonde';
  /** En cellules, le long de x. */
  largeur: number;
  /** En cellules, le long de z. */
  profondeur: number;
  portes: PortePossible[];
  /** Ordre de remplissage : les premiers sont les mieux répartis. */
  emplacements: Emplacement[];
  /** Poids du tirage d'une nouvelle salle ; 0 pour le hall. */
  poids: number;
}

/** Emplacement qui regarde le point (vx, vz). */
function vers(x: number, z: number, vx: number, vz: number): Emplacement {
  const dx = vx - x;
  const dz = vz - z;
  const n = Math.hypot(dx, dz);
  return { x, z, fx: dx / n, fz: dz / n };
}

const FACE: Record<Direction, [number, number]> = { n: [0, -1], e: [1, 0], s: [0, 1], o: [-1, 0] };

/** Emplacement contre un mur, l'œuvre tournée vers `direction`. */
function face(x: number, z: number, direction: Direction): Emplacement {
  const [fx, fz] = FACE[direction];
  return { x, z, fx, fz };
}

function porte(x: number, z: number, direction: Direction): PortePossible {
  return { cellule: { x, z }, direction };
}

/** Les 8 portes d'un carré 2×2 : une par cellule de bord. */
const PORTES_2X2: PortePossible[] = [
  porte(0, 0, 'n'), porte(1, 0, 'n'),
  porte(1, 0, 'e'), porte(1, 1, 'e'),
  porte(1, 1, 's'), porte(0, 1, 's'),
  porte(0, 1, 'o'), porte(0, 0, 'o'),
];

/** Point du cercle de rayon r centré sur (c, c), à l'angle a (0 = nord, sens horaire vu de dessus). */
function surCercle(c: number, r: number, a: number): Emplacement {
  return vers(c + r * Math.sin(a), c - r * Math.cos(a), c, c);
}

const HALL: TypeSalle = {
  id: 'hall',
  forme: 'rect',
  largeur: 2,
  profondeur: 2,
  portes: PORTES_2X2,
  emplacements: [
    face(T, MUR, 's'),
    face(MUR, T, 'e'),
    face(2 * T - MUR, T, 'o'),
    face(T, 2 * T - MUR, 'n'),
    vers(0.55 * T, 0.55 * T, T, T),
    vers(1.45 * T, 0.55 * T, T, T),
    vers(1.45 * T, 1.45 * T, T, T),
    vers(0.55 * T, 1.45 * T, T, T),
  ],
  poids: 0,
};

const PETITE_SALLE: TypeSalle = {
  id: 'petite-salle',
  forme: 'rect',
  largeur: 2,
  profondeur: 1,
  portes: [porte(0, 0, 'n'), porte(1, 0, 'e'), porte(1, 0, 's'), porte(0, 0, 'o')],
  emplacements: [
    face(1.15 * T, MUR, 's'),
    face(0.85 * T, T - MUR, 'n'),
    vers(MUR, MUR, T, T / 2),
    vers(2 * T - MUR, T - MUR, T, T / 2),
    vers(2 * T - MUR, MUR, T, T / 2),
    vers(MUR, T - MUR, T, T / 2),
  ],
  poids: 3,
};

const GRAND_HALL: TypeSalle = {
  id: 'grand-hall',
  forme: 'rect',
  largeur: 3,
  profondeur: 2,
  portes: [
    porte(0, 0, 'n'), porte(1, 0, 'n'), porte(2, 0, 'n'),
    porte(2, 0, 'e'), porte(2, 1, 'e'),
    porte(2, 1, 's'), porte(1, 1, 's'), porte(0, 1, 's'),
    porte(0, 1, 'o'), porte(0, 0, 'o'),
  ],
  emplacements: [
    face(T, MUR, 's'),
    face(2 * T, 2 * T - MUR, 'n'),
    face(3 * T - MUR, T, 'o'),
    face(MUR, T, 'e'),
    face(2 * T, MUR, 's'),
    face(T, 2 * T - MUR, 'n'),
  ],
  poids: 2,
};

const ROTONDE: TypeSalle = {
  id: 'rotonde',
  forme: 'rotonde',
  largeur: 2,
  profondeur: 2,
  portes: PORTES_2X2,
  emplacements: [
    surCercle(T, T - 1.8, 0),
    surCercle(T, T - 1.8, Math.PI / 2),
    surCercle(T, T - 1.8, Math.PI),
    surCercle(T, T - 1.8, -Math.PI / 2),
    // Les socles des diagonales sont dans l'axe des portes : un peu plus loin du mur, ils laissent le seuil dégagé.
    surCercle(T, T - 2.3, Math.PI / 4),
    surCercle(T, T - 2.3, (5 * Math.PI) / 4),
    surCercle(T, T - 2.3, (3 * Math.PI) / 4),
    surCercle(T, T - 2.3, -Math.PI / 4),
  ],
  poids: 2,
};

const COULOIR: TypeSalle = {
  id: 'couloir',
  forme: 'rect',
  largeur: 1,
  profondeur: 3,
  portes: [porte(0, 0, 'n'), porte(0, 1, 'e'), porte(0, 2, 's'), porte(0, 1, 'o')],
  emplacements: [
    face(MUR, 0.6 * T, 'e'),
    face(T - MUR, 1.1 * T, 'o'),
    face(MUR, 1.9 * T, 'e'),
    face(T - MUR, 2.4 * T, 'o'),
    face(T - MUR, 0.6 * T, 'o'),
    face(MUR, 2.4 * T, 'e'),
    face(MUR, 1.1 * T, 'e'),
    face(T - MUR, 1.9 * T, 'o'),
  ],
  poids: 2,
};

export const TYPE_HALL = HALL;
export const TYPES_SALLE: readonly TypeSalle[] = [HALL, PETITE_SALLE, GRAND_HALL, ROTONDE, COULOIR];

