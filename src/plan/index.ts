import { choisir } from '../aleatoire';
import type { Aleatoire } from '../aleatoire';
import { HAUTEUR_YEUX, TAILLE_CELLULE } from '../contracts';
import type { Cellule, Direction, Hall, Id, Plan, PointDeVue, RoleSocle, Salle, Socle } from '../contracts';
import { TYPE_HALL, TYPES_SALLE } from './types';
import type { Emplacement, PortePossible, TypeSalle } from './types';

export { TYPES_SALLE } from './types';
export type { Emplacement, PortePossible, TypeSalle } from './types';

const T = TAILLE_CELLULE;
const TYPES_TIRABLES = TYPES_SALLE.filter((t) => t.poids > 0);
/** Distance entre un socle et le point de vue qui le regarde. */
export const RECUL_SOCLE = 1.8;
/** Distance entre le milieu d'une porte et le point de vue sur son seuil, côté salle. */
export const RECUL_SEUIL = 1.2;
/** Hauteur du point regardé sur une œuvre. */
const HAUTEUR_OEUVRE = 1.1;

const VECTEUR: Record<Direction, [number, number]> = { n: [0, -1], e: [1, 0], s: [0, 1], o: [-1, 0] };
const OPPOSEE: Record<Direction, Direction> = { n: 's', e: 'o', s: 'n', o: 'e' };
const QUART_DE_TOUR: Record<Direction, Direction> = { n: 'e', e: 's', s: 'o', o: 'n' };

const cle = (c: Cellule): string => `${c.x},${c.z}`;
const voisine = (c: Cellule, d: Direction): Cellule => ({ x: c.x + VECTEUR[d][0], z: c.z + VECTEUR[d][1] });

// ───────────────────────────── Géométrie ─────────────────────────────

/** Un type de salle tourné de `rotation` quarts de tour (sens horaire vu de dessus), dans son repère local. */
interface TypeOriente {
  type: TypeSalle;
  rotation: number;
  largeur: number;
  profondeur: number;
  cellules: Cellule[];
  portes: PortePossible[];
  emplacements: Emplacement[];
}

function cellulesLocales(type: TypeSalle): Cellule[] {
  const cellules: Cellule[] = [];
  for (let z = 0; z < type.profondeur; z++) for (let x = 0; x < type.largeur; x++) cellules.push({ x, z });
  return cellules;
}

/** Quart de tour : (x, z) → (profondeur − z, x). */
function quartDeTour(o: TypeOriente): TypeOriente {
  const p = o.profondeur;
  return {
    type: o.type,
    rotation: o.rotation + 1,
    largeur: p,
    profondeur: o.largeur,
    cellules: o.cellules.map((c) => ({ x: p - 1 - c.z, z: c.x })),
    portes: o.portes.map((d) => ({ cellule: { x: p - 1 - d.cellule.z, z: d.cellule.x }, direction: QUART_DE_TOUR[d.direction] })),
    emplacements: o.emplacements.map((e) => ({ x: p * T - e.z, z: e.x, fx: -e.fz, fz: e.fx })),
  };
}

const orientations = new Map<string, TypeOriente[]>();

/** Les 4 orientations d'un type, calculées une fois. */
function orienter(type: TypeSalle): TypeOriente[] {
  let liste = orientations.get(type.id);
  if (!liste) {
    let o: TypeOriente = {
      type,
      rotation: 0,
      largeur: type.largeur,
      profondeur: type.profondeur,
      cellules: cellulesLocales(type),
      portes: type.portes,
      emplacements: type.emplacements,
    };
    liste = [o];
    for (let k = 1; k < 4; k++) {
      o = quartDeTour(o);
      liste.push(o);
    }
    orientations.set(type.id, liste);
  }
  return liste;
}

/** Une salle posée dans le monde : son type orienté et son décalage en cellules. */
interface Pose {
  oriente: TypeOriente;
  dx: number;
  dz: number;
}

function cellulesMonde(p: Pose): Cellule[] {
  return p.oriente.cellules.map((c) => ({ x: c.x + p.dx, z: c.z + p.dz }));
}

function portesMonde(p: Pose): PortePossible[] {
  return p.oriente.portes.map((d) => ({ cellule: { x: d.cellule.x + p.dx, z: d.cellule.z + p.dz }, direction: d.direction }));
}

function centreMonde(p: Pose): [number, number] {
  return [(p.dx + p.oriente.largeur / 2) * T, (p.dz + p.oriente.profondeur / 2) * T];
}

/** Milieu du bord `direction` d'une cellule, en mètres. */
export function milieuPorte(cellule: Cellule, direction: Direction): [number, number] {
  const [vx, vz] = VECTEUR[direction];
  return [(cellule.x + 0.5 + vx / 2) * T, (cellule.z + 0.5 + vz / 2) * T];
}

/** Centre de l'emprise d'une salle, en mètres. */
export function centreSalle(salle: Salle): [number, number] {
  const { x0, z0, x1, z1 } = boite(salle);
  return [((x0 + x1) / 2) * T, ((z0 + z1) / 2) * T];
}

function boite(salle: Pick<Salle, 'cellules'>): { x0: number; z0: number; x1: number; z1: number } {
  const xs = salle.cellules.map((c) => c.x);
  const zs = salle.cellules.map((c) => c.z);
  return { x0: Math.min(...xs), z0: Math.min(...zs), x1: Math.max(...xs) + 1, z1: Math.max(...zs) + 1 };
}

/**
 * Point de vue sur le seuil d'une porte, côté salle, à `RECUL_SEUIL` de l'entrée. Une porte de rotonde ouvre
 * sur un couloir d'accès qui va du bord de la cellule au cercle : le recul se compte depuis l'entrée du cercle.
 */
export function seuilPorte(salle: Pick<Salle, 'forme' | 'cellules'>, cellule: Cellule, direction: Direction): [number, number] {
  const [mx, mz] = milieuPorte(cellule, direction);
  const [vx, vz] = VECTEUR[direction];
  let recul = RECUL_SEUIL;
  if (salle.forme === 'rotonde') {
    const { x0, z0, x1, z1 } = boite(salle);
    const ox = mx - ((x0 + x1) / 2) * T;
    const oz = mz - ((z0 + z1) / 2) * T;
    const rayon = (Math.min(x1 - x0, z1 - z0) * T) / 2;
    const b = ox * vx + oz * vz;
    recul += b - Math.sqrt(b * b - ox * ox - oz * oz + rayon * rayon);
  }
  return [mx - vx * recul, mz - vz * recul];
}

/** Le point (x, z) est dans la salle, à `marge` mètres au moins de ses murs. */
export function contientPoint(salle: Salle, x: number, z: number, marge = 0): boolean {
  const { x0, z0, x1, z1 } = boite(salle);
  if (salle.forme === 'rotonde') {
    const [cx, cz] = centreSalle(salle);
    const rayon = (Math.min(x1 - x0, z1 - z0) * T) / 2;
    return Math.hypot(x - cx, z - cz) <= rayon - marge;
  }
  return x >= x0 * T + marge && x <= x1 * T - marge && z >= z0 * T + marge && z <= z1 * T - marge;
}

// ───────────────────────────── Construction ─────────────────────────────

export interface OeuvreAPlacer {
  oeuvre: Id;
  role: RoleSocle;
}

export interface DemandeSalle {
  souvenir: Id;
  /** Salle où le joueur a fait le lien : la nouvelle salle s'y emboîte si elle a de la place. */
  depuis: string;
  /** La première œuvre prend l'emplacement le plus éloigné de l'entrée, face au visiteur qui entre. */
  oeuvres: OeuvreAPlacer[];
  aleatoire: Aleatoire;
}

export interface PlanEnCours {
  readonly plan: Plan;
  /** Emboîte une nouvelle salle, « Salle n » d'identifiant `sn`, et l'ajoute au plan (la salle d'accueil gagne une ouverture). */
  emboiter(demande: DemandeSalle): Salle;
  /** Une nouvelle salle, quel que soit son type, peut s'emboîter sur `salle`. */
  peutAccueillir(salle: string): boolean;
}

function pointDeVueSocle(salle: string, index: number, socle: Socle, f: [number, number]): PointDeVue {
  const [x, , z] = socle.position;
  return {
    id: `${salle}:socle:${index}`,
    salle,
    position: [x + f[0] * RECUL_SOCLE, HAUTEUR_YEUX, z + f[1] * RECUL_SOCLE],
    regard: [x, HAUTEUR_OEUVRE, z],
    socle: socle.id,
  };
}

function pointDeVueSeuil(salle: Pick<Salle, 'id' | 'forme' | 'cellules'>, cellule: Cellule, direction: Direction, versSalle: string): PointDeVue {
  const [mx, mz] = milieuPorte(cellule, direction);
  const [vx, vz] = VECTEUR[direction];
  const [sx, sz] = seuilPorte(salle, cellule, direction);
  return {
    id: `${salle.id}:porte:${versSalle}`,
    salle: salle.id,
    position: [sx, HAUTEUR_YEUX, sz],
    regard: [mx + vx * 3, HAUTEUR_YEUX, mz + vz * 3],
    versSalle,
  };
}

/**
 * Pose les œuvres sur les emplacements de la salle. La première prend l'emplacement le plus éloigné
 * de `entree` (s'il y en a une), les suivantes les emplacements restants dans l'ordre du type.
 */
function poserSocles(id: string, pose: Pose, oeuvres: OeuvreAPlacer[], entree: [number, number] | null): { socles: Socle[]; faces: [number, number][] } {
  const emplacements = pose.oriente.emplacements.map((e) => ({ ...e, x: e.x + pose.dx * T, z: e.z + pose.dz * T }));
  if (oeuvres.length > emplacements.length) throw new Error(`Salle ${id} : ${oeuvres.length} œuvres pour ${emplacements.length} emplacements`);
  const ordre = emplacements.map((_, i) => i);
  if (entree) {
    let loin = 0;
    let max = -1;
    emplacements.forEach((e, i) => {
      const d = (e.x - entree[0]) ** 2 + (e.z - entree[1]) ** 2;
      if (d > max + 1e-9) {
        max = d;
        loin = i;
      }
    });
    ordre.splice(ordre.indexOf(loin), 1);
    ordre.unshift(loin);
  }
  const socles: Socle[] = [];
  const faces: [number, number][] = [];
  oeuvres.forEach((o, i) => {
    const e = emplacements[ordre[i] as number] as Emplacement;
    socles.push({ id: `${id}:${i}`, position: [e.x, 0, e.z], orientation: Math.atan2(e.fx, e.fz), oeuvre: o.oeuvre, role: o.role });
    faces.push([e.fx, e.fz]);
  });
  return { socles, faces };
}

function batir(id: string, pose: Pose, champs: Pick<Salle, 'nom' | 'souvenir' | 'parent'>, oeuvres: OeuvreAPlacer[], entree: { cellule: Cellule; direction: Direction; versSalle: string } | null): Salle {
  const [cx, cz] = centreMonde(pose);
  const { socles, faces } = poserSocles(id, pose, oeuvres, entree ? milieuPorte(entree.cellule, entree.direction) : null);
  // Le hall regarde vers le nord ; une nouvelle salle, droit devant pour qui entre.
  const [rx, rz] = entree ? VECTEUR[OPPOSEE[entree.direction]] : VECTEUR.n;
  const pointsDeVue: PointDeVue[] = [
    { id: `${id}:centre`, salle: id, position: [cx, HAUTEUR_YEUX, cz], regard: [cx + rx * T, HAUTEUR_YEUX, cz + rz * T] },
    ...socles.map((s, i) => pointDeVueSocle(id, i, s, faces[i] as [number, number])),
  ];
  if (entree) pointsDeVue.push(pointDeVueSeuil({ id, forme: pose.oriente.type.forme, cellules: cellulesMonde(pose) }, entree.cellule, entree.direction, entree.versSalle));
  return {
    id,
    type: pose.oriente.type.id,
    forme: pose.oriente.type.forme,
    ...champs,
    cellules: cellulesMonde(pose),
    ouvertures: entree ? [{ ...entree }] : [],
    socles,
    pointsDeVue,
  };
}

interface Candidat {
  parent: string;
  portParent: PortePossible;
  pose: Pose;
  porte: PortePossible;
}

/** Tirage pondéré par `poids` parmi les types proposés. */
function tirerType(rng: Aleatoire, types: TypeSalle[]): TypeSalle {
  const total = types.reduce((somme, t) => somme + t.poids, 0);
  let r = rng() * total;
  for (const t of types) {
    r -= t.poids;
    if (r < 0) return t;
  }
  return types[types.length - 1] as TypeSalle;
}

/**
 * Plan de départ : le hall d'entrée seul, ses trois réussites et son fantôme.
 * Le fantôme fait face à qui se tient au centre ; les réussites sont à gauche, à droite et derrière.
 */
export function nouveauPlan(hall: Hall): PlanEnCours {
  const poseHall: Pose = { oriente: orienter(TYPE_HALL)[0] as TypeOriente, dx: 0, dz: 0 };
  const salleHall = batir(
    'hall',
    poseHall,
    { nom: 'Hall d’entrée', souvenir: null, parent: null },
    [
      { oeuvre: hall.fantome, role: 'fantome' },
      { oeuvre: hall.reussites[0], role: 'reussite' },
      { oeuvre: hall.reussites[1], role: 'reussite' },
      { oeuvre: hall.reussites[2], role: 'reussite' },
    ],
    null,
  );
  const plan: Plan = { salles: [salleHall] };
  const poses = new Map<string, Pose>([['hall', poseHall]]);
  const occupees = new Map<string, string>(salleHall.cellules.map((c) => [cle(c), 'hall']));
  const parId = new Map<string, Salle>([['hall', salleHall]]);

  /** Salles dans l'ordre de leur distance à `depart` dans le graphe des portes. */
  function parcours(depart: string): string[] {
    const vues = new Set([depart]);
    const file = [depart];
    for (let i = 0; i < file.length; i++) {
      for (const o of (parId.get(file[i] as string) as Salle).ouvertures) {
        if (!vues.has(o.versSalle)) {
          vues.add(o.versSalle);
          file.push(o.versSalle);
        }
      }
    }
    return file;
  }

  function candidats(parent: string, type: TypeSalle): Candidat[] {
    const liste: Candidat[] = [];
    for (const pp of portesMonde(poses.get(parent) as Pose)) {
      const cible = voisine(pp.cellule, pp.direction);
      if (occupees.has(cle(cible))) continue;
      const attendue = OPPOSEE[pp.direction];
      for (const oriente of orienter(type)) {
        for (const porte of oriente.portes) {
          if (porte.direction !== attendue) continue;
          const pose: Pose = { oriente, dx: cible.x - porte.cellule.x, dz: cible.z - porte.cellule.z };
          if (cellulesMonde(pose).some((c) => occupees.has(cle(c)))) continue;
          liste.push({ parent, portParent: pp, pose, porte: { cellule: cible, direction: attendue } });
        }
      }
    }
    return liste;
  }

  function emboiter(d: DemandeSalle): Salle {
    const numero = plan.salles.length;
    const id = `s${numero}`;
    const depart = parId.has(d.depuis) ? d.depuis : 'hall';
    for (const hote of parcours(depart)) {
      // Le type est tiré, selon les poids, parmi ceux qui tiennent sur cette salle ; quand la place manque, c’est souvent un couloir.
      const possibles = TYPES_TIRABLES.map((type) => ({ type, liste: candidats(hote, type) })).filter((p) => p.liste.length);
      if (possibles.length) {
        const type = tirerType(d.aleatoire, possibles.map((p) => p.type));
        const c = choisir(d.aleatoire, possibles.find((p) => p.type === type)?.liste ?? []);
        const salle = batir(
          id,
          c.pose,
          { nom: `Salle ${numero}`, souvenir: d.souvenir, parent: c.parent },
          d.oeuvres,
          { cellule: c.porte.cellule, direction: c.porte.direction, versSalle: c.parent },
        );
        const parent = parId.get(c.parent) as Salle;
        parent.ouvertures.push({ cellule: { ...c.portParent.cellule }, direction: c.portParent.direction, versSalle: id });
        parent.pointsDeVue.push(pointDeVueSeuil(parent, c.portParent.cellule, c.portParent.direction, id));
        plan.salles.push(salle);
        poses.set(id, c.pose);
        parId.set(id, salle);
        for (const cell of salle.cellules) occupees.set(cle(cell), id);
        return salle;
      }
    }
    // Impossible : la salle la plus excentrée a toujours une porte libre vers l'extérieur.
    throw new Error(`Aucune place pour la salle ${id}`);
  }

  const peutAccueillir = (salle: string): boolean => poses.has(salle) && TYPES_TIRABLES.some((t) => candidats(salle, t).length > 0);

  return { plan, emboiter, peutAccueillir };
}
