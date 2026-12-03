/** Les ondes gravitationnelles : deux trous noirs qui tournent l'un autour de l'autre au fond d'une toile d'espace-temps dorée qui ondule. */
import { CylinderGeometry, Group, PlaneGeometry, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, metal, segments, tige } from '../outils';

const NAPPE = 0.98;
const COTE = 1.1;

/** Hauteur de la toile : un puits au centre et des rides qui s'en éloignent. */
function hauteur(x: number, z: number, s: number): number {
  const r = Math.hypot(x, z);
  return -0.36 * Math.exp(-(r * r) / 0.035) + 0.035 * Math.sin(r * 22 - s * 4) * Math.exp(-r * 1.4);
}

const ondesGravitationnelles: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  const toile = lueur(PALETTE.reussite, 0.7, { wireframe: true });
  const disque = lueur(PALETTE.souvenir, 1);
  const or = metal(PALETTE.reussite, { metalness: 0.6, roughness: 0.3 });

  maillage(new CylinderGeometry(0.44, 0.5, 0.07, segments(c, 16, 6)), socle, racine, 0, 0.035, 0);
  for (const x of [-0.34, 0.34]) {
    for (const z of [-0.34, 0.34]) tige(new Vector3(x, 0.07, z), new Vector3(x, NAPPE + hauteur(x, z, 0) - 0.01, z), 0.016, or, racine, 5);
  }

  // Toile de l'espace-temps.
  const n = segments(c, 18, 9);
  const geo = new PlaneGeometry(COTE, COTE, n, n);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.getAttribute('position');
  const base = Array.from({ length: pos.count }, (_, i) => [pos.getX(i), pos.getZ(i)] as const);
  maillage(geo, toile, racine, 0, NAPPE, 0);

  // Deux trous noirs cerclés de lumière.
  const couple = new Group();
  couple.position.y = NAPPE + 0.16;
  racine.add(couple);
  const trous = [0, 1].map((i) => {
    const t = new Group();
    couple.add(t);
    t.position.y = i ? -0.05 : 0.07;
    maillage(new SphereGeometry(0.075, segments(c, 10, 6), segments(c, 6, 4)), socle, t);
    const disqueAccr = maillage(new TorusGeometry(0.125, 0.03, 4, segments(c, 20, 10)), disque, t);
    disqueAccr.rotation.x = Math.PI / 2 - 0.3 + (i ? 0.15 : -0.15);
    disqueAccr.scale.z = 0.5;
    const lisere = maillage(new TorusGeometry(0.09, 0.014, 3, segments(c, 16, 8)), disque, t);
    lisere.rotation.x = Math.PI / 2 - 0.3 + (i ? 0.15 : -0.15);
    return t;
  });
  const depart = c.aleatoire() * Math.PI * 2;

  animer(racine, (s) => {
    for (let i = 0; i < base.length; i++) {
      const [x, z] = base[i]!;
      pos.setY(i, hauteur(x, z, s));
    }
    pos.needsUpdate = true;
    const a = depart + s * 1.6;
    trous.forEach((t, i) => t.position.set(Math.cos(a + i * Math.PI) * 0.25, t.position.y, Math.sin(a + i * Math.PI) * 0.25));
  });
  return racine;
};

export default ondesGravitationnelles;
