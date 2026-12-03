/** Le premier médicament CRISPR : des ciseaux de lumière coupent la double hélice d'ADN, au-dessus de globules rouges redevenus ronds. */
import { ConeGeometry, CylinderGeometry, Group, IcosahedronGeometry, TorusGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, peindre, segments, tige } from '../outils';

const BAS = 0.22;
const HAUT = 1.44;
const RAYON = 0.17;
const PAIRES = [
  [PALETTE.souvenir, '#c9b3ff'],
  ['#9be38f', '#ff9de2'],
] as const;

const casgevy: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  const or = metal(PALETTE.reussite, { metalness: 0.5 });
  const peint = matiere(PALETTE.texte, { vertexColors: true, roughness: 0.45 });
  const ciseau = lueur(PALETTE.texte, 1.1);

  maillage(new CylinderGeometry(0.46, 0.5, 0.07, segments(c, 20, 8)), socle, racine, 0, 0.035, 0);
  tige(new Vector3(0, 0.07, 0), new Vector3(0, BAS, 0), 0.03, socle, racine);

  // La double hélice, ouverte à mi-hauteur par la coupure.
  const helice = new Group();
  racine.add(helice);
  const n = c.leger ? 13 : 19;
  const coupure = Math.floor(n / 2);
  const Ycoupure = BAS + (coupure / (n - 1)) * (HAUT - BAS);
  const perle = new IcosahedronGeometry(0.035, 0);
  const brins: Vector3[][] = [[], []];
  for (let i = 0; i < n; i++) {
    const y = BAS + (i / (n - 1)) * (HAUT - BAS) + (i === coupure ? 0 : Math.sign(i - coupure) * 0.04);
    const a = i * 0.55;
    const p = new Vector3(Math.cos(a) * RAYON, y, Math.sin(a) * RAYON);
    const q = new Vector3(-p.x, y, -p.z);
    if (i === coupure) continue;
    maillage(perle, or, helice, p.x, p.y, p.z);
    maillage(perle, or, helice, q.x, q.y, q.z);
    const milieu = new Vector3(0, y, 0);
    const paire = PAIRES[Math.floor(c.aleatoire() * PAIRES.length)] ?? PAIRES[0];
    const sens = c.aleatoire() < 0.5;
    peindre(tige(p, milieu, 0.016, peint, helice, 5).geometry as CylinderGeometry, sens ? paire[0] : paire[1]);
    peindre(tige(milieu, q, 0.016, peint, helice, 5).geometry as CylinderGeometry, sens ? paire[1] : paire[0]);
    for (const [k, point] of [p, q].entries()) {
      const prec = brins[k]!.at(-1);
      if (prec && Math.abs(prec.y - point.y) < 0.12) tige(prec, point, 0.012, or, helice, 4);
      brins[k]!.push(point);
    }
  }

  // Les ciseaux moléculaires, lames pointées sur la coupure.
  const ciseaux = new Group();
  ciseaux.position.set(0.38, Ycoupure, 0.18);
  ciseaux.rotation.y = -0.4;
  racine.add(ciseaux);
  const lames = [1, -1].map((cote) => {
    const pivot = new Group();
    ciseaux.add(pivot);
    const lame = maillage(new ConeGeometry(0.035, 0.3, 4), ciseau, pivot, -0.15, 0, 0);
    lame.rotation.z = Math.PI / 2;
    lame.scale.z = 0.35;
    const anneau = maillage(new TorusGeometry(0.045, 0.012, 4, segments(c, 12, 6)), ciseau, pivot, 0.1, cote * 0.05, 0);
    anneau.scale.y = 0.8;
    return { pivot, cote };
  });
  maillage(new IcosahedronGeometry(0.018, 0), or, ciseaux, 0, 0, 0.02);

  // Des globules rouges guéris, bien ronds, au pied de l'hélice.
  const globule = peindre(new TorusGeometry(0.06, 0.03, 4, segments(c, 12, 6)), '#ff9de2');
  const centre = peindre(new CylinderGeometry(0.05, 0.05, 0.02, segments(c, 10, 6)), '#ff8a5c');
  const globules = [0, 1, 2].map((i) => {
    const a = Math.PI * (0.2 + i * 0.3) + c.aleatoire() * 0.2;
    const g = new Group();
    g.position.set(Math.cos(a) * 0.36, 0.16, Math.sin(a) * 0.36);
    g.rotation.x = -0.9;
    racine.add(g);
    maillage(globule, peint, g);
    maillage(centre, peint, g).rotation.x = Math.PI / 2;
    return g;
  });

  animer(racine, (s) => {
    helice.rotation.y = s * 0.4;
    const ouverture = 0.12 + Math.abs(Math.sin(s * 1.8)) * 0.3;
    lames.forEach(({ pivot, cote }) => (pivot.rotation.z = cote * ouverture));
    globules.forEach((g, i) => (g.position.y = 0.16 + Math.sin(s * 1.2 + i * 2) * 0.03));
  });
  return racine;
};

export default casgevy;
