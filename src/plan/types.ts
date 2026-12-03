import type { Cellule, Direction } from '../contracts';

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
    face(6, 1.6, 's'),
    face(1.6, 6, 'e'),
    face(10.4, 6, 'o'),
    face(6, 10.4, 'n'),
    vers(3.2, 3.2, 6, 6),
    vers(8.8, 3.2, 6, 6),
    vers(8.8, 8.8, 6, 6),
    vers(3.2, 8.8, 6, 6),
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
    face(7, 1.3, 's'),
    face(5, 4.7, 'n'),
    vers(1.3, 1.3, 6, 3),
    vers(10.7, 4.7, 6, 3),
    vers(10.7, 1.3, 6, 3),
    vers(1.3, 4.7, 6, 3),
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
    face(6, 1.5, 's'),
    face(12, 10.5, 'n'),
    face(16.5, 6, 'o'),
    face(1.5, 6, 'e'),
    face(12, 1.5, 's'),
    face(6, 10.5, 'n'),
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
    surCercle(6, 4.2, 0),
    surCercle(6, 4.2, Math.PI / 2),
    surCercle(6, 4.2, Math.PI),
    surCercle(6, 4.2, -Math.PI / 2),
    surCercle(6, 3.9, Math.PI / 4),
    surCercle(6, 3.9, (5 * Math.PI) / 4),
    surCercle(6, 3.9, (3 * Math.PI) / 4),
    surCercle(6, 3.9, -Math.PI / 4),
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
    face(1.3, 3.5, 'e'),
    face(4.7, 6.5, 'o'),
    face(1.3, 11.5, 'e'),
    face(4.7, 14.5, 'o'),
    face(4.7, 3.5, 'o'),
    face(1.3, 14.5, 'e'),
    face(1.3, 6.5, 'e'),
    face(4.7, 11.5, 'o'),
  ],
  poids: 2,
};

export const TYPE_HALL = HALL;
export const TYPES_SALLE: readonly TypeSalle[] = [HALL, PETITE_SALLE, GRAND_HALL, ROTONDE, COULOIR];

