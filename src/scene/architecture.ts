/** Architecture d'une salle générée depuis `Salle` : sol, murs avec embrasures, liserés lumineux, nom, poussière. */
import * as THREE from 'three';
import { aleatoire, deriver } from '../aleatoire';
import { HAUTEUR_PLAFOND, TAILLE_CELLULE } from '../contracts';
import type { Direction, Ouverture, Salle } from '../contracts';
import { PALETTE } from '../palette';
import { couleur, mergeIndexees, type Materiaux } from './materiaux';
import { peindreEnseigne, peindreNom } from './textes';

const T = TAILLE_CELLULE;
const HP = HAUTEUR_PLAFOND;
/** Épaisseur d'un mur : chaque salle pose le sien en retrait de son bord, deux salles voisines ne se chevauchent pas. */
export const EPAISSEUR = 0.24;
export const LARGEUR_PORTE = 2.0;
export const HAUTEUR_PORTE = 3.0;

const NORMALES: Record<Direction, [number, number]> = { n: [0, -1], s: [0, 1], e: [1, 0], o: [-1, 0] };

/** Porte vue depuis une salle : centre du seuil (x, z) et normale sortante. */
export interface PorteLocale {
  cle: string;
  cx: number;
  cz: number;
  nx: number;
  nz: number;
}

export function bordDe(o: Pick<Ouverture, 'cellule' | 'direction'>): PorteLocale {
  const [nx, nz] = NORMALES[o.direction];
  const { x, z } = o.cellule;
  const cx = nx === 0 ? x * T + T / 2 : nx > 0 ? (x + 1) * T : x * T;
  const cz = nz === 0 ? z * T + T / 2 : nz > 0 ? (z + 1) * T : z * T;
  return { cle: `${Math.round(cx * 10)}:${Math.round(cz * 10)}`, cx, cz, nx, nz };
}

export interface Emprise {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

export function empriseDe(salle: Salle): Emprise {
  const xs = salle.cellules.map((c) => c.x);
  const zs = salle.cellules.map((c) => c.z);
  return { x0: Math.min(...xs) * T, x1: (Math.max(...xs) + 1) * T, z0: Math.min(...zs) * T, z1: (Math.max(...zs) + 1) * T };
}

export interface Architecture {
  groupe: THREE.Group;
  sol: THREE.Mesh;
  murs: THREE.Mesh;
  /** Zones invisibles des repères au sol : anneaux (genre 'pv') et flèches de porte (genre 'porte'). */
  reperes: THREE.Mesh[];
  /** Anneaux au sol, un par point de vue (hors seuils de porte), dans l'ordre de `idsAnneaux`. */
  anneaux: THREE.InstancedMesh;
  idsAnneaux: string[];
  positionsAnneaux: THREE.Vector3[];
  liberer(): void;
}

/** Accumulateur de boîtes orientées (murs ou liserés), fusionnées en une seule géométrie. */
class Boites {
  private geos: THREE.BufferGeometry[] = [];
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private y = new THREE.Vector3(0, 1, 0);

  /** Boîte de longueur `l` le long de (tx, tz), centrée en (x, y, z). `teinte` donne la couleur d'un sommet selon sa hauteur. */
  ajouter(l: number, h: number, e: number, x: number, y: number, z: number, tx: number, tz: number, teinte: (y: number) => THREE.Color): void {
    const g = new THREE.BoxGeometry(l, h, e);
    this.q.setFromAxisAngle(this.y, Math.atan2(-tz, tx));
    this.m.compose(new THREE.Vector3(x, y, z), this.q, new THREE.Vector3(1, 1, 1));
    g.applyMatrix4(this.m);
    const pos = g.getAttribute('position');
    const cols = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) teinte(pos.getY(i)).toArray(cols, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    this.geos.push(g);
  }

  ajouterGeometrie(g: THREE.BufferGeometry, c: THREE.Color): void {
    const n = g.getAttribute('position').count;
    const cols = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(cols, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    if (!g.index) g.setIndex([...Array(n).keys()]);
    this.geos.push(g);
  }

  fusion(): THREE.BufferGeometry {
    const g = mergeIndexees(this.geos);
    for (const x of this.geos) x.dispose();
    g.computeBoundingSphere();
    return g;
  }
}

const BAS = new THREE.Color(1, 1, 1);
const HAUT = new THREE.Color(0.32, 0.34, 0.45);
const teinteMur = (y: number) => BAS.clone().lerp(HAUT, Math.min(1, Math.max(0, y / HP)) ** 0.8);
const C_PLINTHE = couleur(PALETTE.souvenir, 0.55);
const C_CORNICHE = couleur(PALETTE.lumiere, 0.45);
const C_PORTE = couleur(PALETTE.reussite, 0.85);
const C_INCRUSTATION = couleur(PALETTE.fantome, 0.22);
const fixe = (c: THREE.Color) => () => c;

/** Pan de mur de `l` mètres centré en (x, z), tangente (tx, tz), normale sortante (nx, nz), avec ou sans porte au milieu. */
function panDeMur(murs: Boites, liseres: Boites, l: number, x: number, z: number, tx: number, tz: number, nx: number, nz: number, porte: boolean, pilastres = false): void {
  const mx = x - nx * (EPAISSEUR / 2);
  const mz = z - nz * (EPAISSEUR / 2);
  const fx = x - nx * (EPAISSEUR + 0.012);
  const fz = z - nz * (EPAISSEUR + 0.012);
  liseres.ajouter(l, 0.05, 0.03, fx, HP - 0.08, fz, tx, tz, fixe(C_CORNICHE));
  if (pilastres) {
    for (const s of [-1, 1]) {
      const d = s * (l / 4);
      murs.ajouter(0.36, HP, 0.12, mx + tx * d - nx * (EPAISSEUR / 2 + 0.06), HP / 2, mz + tz * d - nz * (EPAISSEUR / 2 + 0.06), tx, tz, teinteMur);
    }
  }
  if (!porte) {
    murs.ajouter(l, HP, EPAISSEUR, mx, HP / 2, mz, tx, tz, teinteMur);
    liseres.ajouter(l, 0.04, 0.03, fx, 0.1, fz, tx, tz, fixe(C_PLINTHE));
    return;
  }
  const cote = (l - LARGEUR_PORTE) / 2;
  for (const s of [-1, 1]) {
    const d = s * (LARGEUR_PORTE / 2 + cote / 2);
    murs.ajouter(cote, HP, EPAISSEUR, mx + tx * d, HP / 2, mz + tz * d, tx, tz, teinteMur);
    liseres.ajouter(cote, 0.04, 0.03, fx + tx * d, 0.1, fz + tz * d, tx, tz, fixe(C_PLINTHE));
    const j = s * (LARGEUR_PORTE / 2 + 0.03);
    liseres.ajouter(0.05, HAUTEUR_PORTE, 0.03, fx + tx * j, HAUTEUR_PORTE / 2, fz + tz * j, tx, tz, fixe(C_PORTE));
  }
  murs.ajouter(LARGEUR_PORTE, HP - HAUTEUR_PORTE, EPAISSEUR, mx, (HP + HAUTEUR_PORTE) / 2, mz, tx, tz, teinteMur);
  liseres.ajouter(LARGEUR_PORTE + 0.11, 0.05, 0.03, fx, HAUTEUR_PORTE + 0.025, fz, tx, tz, fixe(C_PORTE));
}

function mursRect(salle: Salle, portes: Map<string, PorteLocale>, murs: Boites, liseres: Boites): void {
  const dans = new Set(salle.cellules.map((c) => `${c.x}:${c.z}`));
  for (const c of salle.cellules) {
    for (const d of ['n', 's', 'e', 'o'] as const) {
      const [nx, nz] = NORMALES[d];
      if (dans.has(`${c.x + nx}:${c.z + nz}`)) continue;
      const b = bordDe({ cellule: c, direction: d });
      panDeMur(murs, liseres, T, b.cx, b.cz, -nz, nx, nx, nz, portes.has(b.cle), true);
    }
  }
}

function mursRotonde(e: Emprise, portes: PorteLocale[], murs: Boites, liseres: Boites, segments: number): { cx: number; cz: number; r: number } {
  const cx = (e.x0 + e.x1) / 2;
  const cz = (e.z0 + e.z1) / 2;
  const r = Math.min(e.x1 - e.x0, e.z1 - e.z0) / 2 - EPAISSEUR / 2 - 0.05;
  const pas = (Math.PI * 2) / segments;
  const corde = 2 * r * Math.sin(pas / 2) + 0.03;
  for (let i = 0; i < segments; i++) {
    const a = (i + 0.5) * pas;
    const ux = Math.cos(a);
    const uz = Math.sin(a);
    const px = cx + ux * r;
    const pz = cz + uz * r;
    const ouvert = portes.some((p) => (px - cx) * p.nx + (pz - cz) * p.nz > 0 && Math.abs((px - p.cx) * -p.nz + (pz - p.cz) * p.nx) < LARGEUR_PORTE / 2 + corde * 0.35);
    // Le pan est posé sur le cercle médian : on le décale de la demi-épaisseur pour réutiliser panDeMur.
    const ex = px + ux * (EPAISSEUR / 2);
    const ez = pz + uz * (EPAISSEUR / 2);
    if (!ouvert) panDeMur(murs, liseres, corde, ex, ez, -uz, ux, ux, uz, false);
    else {
      murs.ajouter(corde, HP - HAUTEUR_PORTE, EPAISSEUR, px, (HP + HAUTEUR_PORTE) / 2, pz, -uz, ux, teinteMur);
      liseres.ajouter(corde, 0.05, 0.03, px - ux * (EPAISSEUR / 2 + 0.012), HP - 0.08, pz - uz * (EPAISSEUR / 2 + 0.012), -uz, ux, fixe(C_CORNICHE));
    }
  }
  // Couloir d'accès entre le bord de la cellule et le cercle.
  for (const p of portes) {
    const tx = -p.nz;
    const tz = p.nx;
    let profondeur = 0;
    for (const s of [-1, 1]) {
      const off = s * (LARGEUR_PORTE / 2 + EPAISSEUR / 2);
      const ox = p.cx + tx * off - cx;
      const oz = p.cz + tz * off - cz;
      const b = ox * p.nx + oz * p.nz;
      const disc = b * b - (ox * ox + oz * oz - r * r);
      if (disc < 0) continue;
      const t = b - Math.sqrt(disc) + 0.15;
      if (t < 0.1) continue;
      profondeur = Math.max(profondeur, t);
      murs.ajouter(t, HP, EPAISSEUR, p.cx + tx * off - p.nx * (t / 2), HP / 2, p.cz + tz * off - p.nz * (t / 2), p.nx, p.nz, teinteMur);
      const fo = s * (LARGEUR_PORTE / 2 - 0.012);
      liseres.ajouter(t, 0.04, 0.03, p.cx + tx * fo - p.nx * (t / 2), 0.1, p.cz + tz * fo - p.nz * (t / 2), p.nx, p.nz, fixe(C_PLINTHE));
    }
    if (profondeur > 0) {
      murs.ajouter(profondeur, HP - HAUTEUR_PORTE, LARGEUR_PORTE + 0.02, p.cx - p.nx * (profondeur / 2), (HP + HAUTEUR_PORTE) / 2, p.cz - p.nz * (profondeur / 2), p.nx, p.nz, teinteMur);
    }
    const fx = p.cx - p.nx * 0.03;
    const fz = p.cz - p.nz * 0.03;
    for (const s of [-1, 1]) {
      const j = s * (LARGEUR_PORTE / 2 + 0.03);
      liseres.ajouter(0.05, HAUTEUR_PORTE, 0.03, fx + tx * j, HAUTEUR_PORTE / 2, fz + tz * j, tx, tz, fixe(C_PORTE));
    }
    liseres.ajouter(LARGEUR_PORTE + 0.11, 0.05, 0.03, fx, HAUTEUR_PORTE + 0.025, fz, tx, tz, fixe(C_PORTE));
  }
  return { cx, cz, r };
}

function incrustationsRect(e: Emprise, liseres: Boites): void {
  const m = 0.9;
  const l = e.x1 - e.x0 - 2 * m;
  const p = e.z1 - e.z0 - 2 * m;
  const xm = (e.x0 + e.x1) / 2;
  const zm = (e.z0 + e.z1) / 2;
  liseres.ajouter(l, 0.004, 0.05, xm, 0.004, e.z0 + m, 1, 0, fixe(C_INCRUSTATION));
  liseres.ajouter(l, 0.004, 0.05, xm, 0.004, e.z1 - m, 1, 0, fixe(C_INCRUSTATION));
  liseres.ajouter(p, 0.004, 0.05, e.x0 + m, 0.004, zm, 0, 1, fixe(C_INCRUSTATION));
  liseres.ajouter(p, 0.004, 0.05, e.x1 - m, 0.004, zm, 0, 1, fixe(C_INCRUSTATION));
}

/**
 * Où accrocher le nom (ou l'enseigne) : d'abord le mur que regarde le point de vue central, sinon un autre mur,
 * jamais devant une porte ni derrière un socle. `libre` est faux si aucun mur ne convient (on monte alors au-dessus).
 */
function placerNom(
  salle: Salle,
  e: Emprise,
  rotonde: { cx: number; cz: number; r: number } | null,
  portes: PorteLocale[],
  largeurVoulue: number,
): { x: number; z: number; angle: number; largeur: number; libre: boolean } {
  const pv = salle.pointsDeVue.find((p) => p.id === `${salle.id}:centre`) ?? salle.pointsDeVue[0];
  const ox = pv?.position[0] ?? (e.x0 + e.x1) / 2;
  const oz = pv?.position[2] ?? (e.z0 + e.z1) / 2;
  let dx = (pv?.regard[0] ?? ox) - ox;
  let dz = (pv?.regard[2] ?? oz - 1) - oz;
  const n = Math.hypot(dx, dz);
  if (n < 1e-6) [dx, dz] = [0, -1];
  else [dx, dz] = [dx / n, dz / n];
  const essais: [number, number][] = [
    [dx, dz],
    [-dx, -dz],
    [-dz, dx],
    [dz, -dx],
  ];
  let premier: { x: number; z: number; angle: number; largeur: number; libre: boolean } | null = null;
  for (const [ux, uz] of essais) {
    let t: number;
    let largeur: number;
    let recul: number;
    if (rotonde) {
      const px = ox - rotonde.cx;
      const pz = oz - rotonde.cz;
      const b = px * ux + pz * uz;
      const ri = rotonde.r - EPAISSEUR / 2;
      t = -b + Math.sqrt(Math.max(0, b * b - (px * px + pz * pz - ri * ri)));
      largeur = Math.min(largeurVoulue, ri * 0.9);
      recul = ri - Math.sqrt(ri * ri - (largeur / 2) ** 2) + 0.04;
    } else {
      const tx = ux > 1e-6 ? (e.x1 - ox) / ux : ux < -1e-6 ? (e.x0 - ox) / ux : Infinity;
      const tz = uz > 1e-6 ? (e.z1 - oz) / uz : uz < -1e-6 ? (e.z0 - oz) / uz : Infinity;
      t = Math.min(tx, tz);
      largeur = largeurVoulue;
      recul = EPAISSEUR + 0.2;
    }
    const x = ox + ux * (t - recul);
    const z = oz + uz * (t - recul);
    const lieu = { x, z, angle: Math.atan2(-ux, -uz), largeur, libre: true };
    const gene =
      portes.some((p) => Math.hypot(p.cx - x, p.cz - z) < largeur / 2 + LARGEUR_PORTE / 2 + 0.2) ||
      salle.socles.some((s) => Math.hypot(s.position[0] - x, s.position[2] - z) < largeur / 2 + 1.6);
    if (!gene) return lieu;
    premier ??= { ...lieu, libre: false };
  }
  return premier!;
}

export function construireArchitecture(
  salle: Salle,
  portes: PorteLocale[],
  mats: Materiaux,
  mobile: boolean,
  sousTitre: string | null,
  enseigne: HTMLImageElement | null,
): Architecture {
  const groupe = new THREE.Group();
  groupe.name = `architecture:${salle.id}`;
  const e = empriseDe(salle);
  const murs = new Boites();
  const liseres = new Boites();
  let rotonde: { cx: number; cz: number; r: number } | null = null;

  if (salle.forme === 'rotonde') {
    rotonde = mursRotonde(e, portes, murs, liseres, mobile ? 36 : 56);
    const ri = rotonde.r - EPAISSEUR / 2;
    for (const [a, b] of [
      [ri - 0.75, ri - 0.7],
      [1.05, 1.1],
    ] as const) {
      liseres.ajouterGeometrie(new THREE.RingGeometry(a, b, mobile ? 48 : 96).rotateX(-Math.PI / 2).translate(rotonde.cx, 0.006, rotonde.cz), C_INCRUSTATION);
    }
  } else {
    mursRect(salle, new Map(portes.map((p) => [p.cle, p])), murs, liseres);
    incrustationsRect(e, liseres);
  }

  const geoMurs = murs.fusion();
  const mMurs = new THREE.Mesh(geoMurs, mats.mur);
  mMurs.userData.genre = 'mur';
  const mLiseres = new THREE.Mesh(liseres.fusion(), mats.liseres);

  const geoSol = new THREE.PlaneGeometry(e.x1 - e.x0, e.z1 - e.z0).rotateX(-Math.PI / 2).translate((e.x0 + e.x1) / 2, 0, (e.z0 + e.z1) / 2);
  const pos = geoSol.getAttribute('position');
  const uv = geoSol.getAttribute('uv');
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 4, -pos.getZ(i) / 4);
  const sol = new THREE.Mesh(geoSol, mats.sol);
  sol.userData.genre = 'sol';

  // Nom de la salle à mi-hauteur du mur ; dans le hall, l'enseigne du musée (emblème, « Ratiscope », nom du hall).
  const estHall = salle.parent === null;
  const canvas = document.createElement('canvas');
  canvas.width = estHall ? 1024 : 2048;
  canvas.height = estHall ? 1024 : 384;
  const peindre = () => (estHall ? peindreEnseigne(canvas, enseigne, salle.nom) : peindreNom(canvas, salle.nom, sousTitre));
  peindre();
  const texNom = new THREE.CanvasTexture(canvas);
  texNom.colorSpace = THREE.SRGBColorSpace;
  texNom.anisotropy = 4;
  void document.fonts?.ready.then(() => {
    peindre();
    texNom.needsUpdate = true;
  });
  if (estHall && enseigne && !enseigne.complete) {
    enseigne.addEventListener('load', () => {
      peindre();
      texNom.needsUpdate = true;
    });
  }
  let lieu = placerNom(salle, e, rotonde, portes, estHall ? 2.6 : 5.4);
  // Aucun mur libre : l'enseigne rapetisse et tout monte sous la corniche, au-dessus des portes et des sculptures.
  if (!lieu.libre && estHall) lieu = { ...placerNom(salle, e, rotonde, portes, 1.8), libre: false };
  const matNom = new THREE.MeshBasicMaterial({ map: texNom, transparent: true, depthWrite: false, toneMapped: false });
  const hauteurPlan = (lieu.largeur * canvas.height) / canvas.width;
  const nom = new THREE.Mesh(new THREE.PlaneGeometry(lieu.largeur, hauteurPlan), matNom);
  const yMilieu = estHall ? 2.45 : 2.35;
  nom.position.set(lieu.x, lieu.libre ? yMilieu : HAUTEUR_PLAFOND - 0.12 - hauteurPlan / 2, lieu.z);
  nom.rotation.y = lieu.angle;

  // Poussière de souvenirs qui dérive dans la salle.
  const rng = aleatoire(deriver(7, salle.id));
  const n = mobile ? 28 : 64;
  const p = new Float32Array(n * 3);
  const phase = new Float32Array(n);
  const taille = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    p[i * 3] = e.x0 + 0.8 + rng() * (e.x1 - e.x0 - 1.6);
    p[i * 3 + 1] = 0.4 + rng() * 3.4;
    p[i * 3 + 2] = e.z0 + 0.8 + rng() * (e.z1 - e.z0 - 1.6);
    phase[i] = rng();
    taille[i] = 6 + rng() * 10;
  }
  const geoPoussiere = new THREE.BufferGeometry();
  geoPoussiere.setAttribute('position', new THREE.BufferAttribute(p, 3));
  geoPoussiere.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
  geoPoussiere.setAttribute('aTaille', new THREE.BufferAttribute(taille, 1));
  const poussiere = new THREE.Points(geoPoussiere, mats.poussiere);
  poussiere.frustumCulled = false;

  // Repères façon Street View : un anneau par point de vue, une flèche au sol devant chaque porte.
  const pvs = salle.pointsDeVue.filter((p) => !p.versSalle);
  const anneaux = new THREE.InstancedMesh(mats.geo.anneauSol, mats.repere, Math.max(1, pvs.length));
  anneaux.count = pvs.length;
  anneaux.frustumCulled = false;
  const reperes: THREE.Mesh[] = [];
  const positionsAnneaux = pvs.map((p) => new THREE.Vector3(p.position[0], 0.014, p.position[2]));
  const m = new THREE.Matrix4();
  positionsAnneaux.forEach((p, i) => {
    anneaux.setMatrixAt(i, m.makeTranslation(p.x, p.y, p.z));
    const zone = new THREE.Mesh(mats.geo.zoneRepere, mats.invisible);
    zone.position.set(p.x, 0, p.z);
    zone.userData = { genre: 'pv', id: pvs[i]!.id, repere: 'anneau' };
    reperes.push(zone);
  });
  const fleches = new THREE.InstancedMesh(mats.geo.fleche, mats.repere, Math.max(1, portes.length));
  fleches.count = portes.length;
  fleches.frustumCulled = false;
  const q = new THREE.Quaternion();
  const axe = new THREE.Vector3(0, 1, 0);
  portes.forEach((p, i) => {
    const angle = Math.atan2(-p.nx, -p.nz);
    const pos = new THREE.Vector3(p.cx - p.nx * 1.4, 0.016, p.cz - p.nz * 1.4);
    fleches.setMatrixAt(i, m.compose(pos, q.setFromAxisAngle(axe, angle), new THREE.Vector3(1, 1, 1)));
    const zone = new THREE.Mesh(mats.geo.zoneRepere, mats.invisible);
    zone.position.set(pos.x, 0, pos.z);
    zone.rotation.y = angle;
    zone.userData = { genre: 'porte', cle: p.cle, repere: 'fleche' };
    reperes.push(zone);
  });

  groupe.add(sol, mMurs, mLiseres, nom, poussiere, anneaux, fleches, ...reperes);
  groupe.traverse((o) => {
    o.updateMatrix();
    o.matrixAutoUpdate = false;
  });

  return {
    groupe,
    sol,
    murs: mMurs,
    reperes,
    anneaux,
    idsAnneaux: pvs.map((p) => p.id),
    positionsAnneaux,
    liberer() {
      geoMurs.dispose();
      mLiseres.geometry.dispose();
      geoSol.dispose();
      nom.geometry.dispose();
      matNom.dispose();
      texNom.dispose();
      geoPoussiere.dispose();
      anneaux.dispose();
      fleches.dispose();
    },
  };
}
