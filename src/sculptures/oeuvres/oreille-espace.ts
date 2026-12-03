/** Le chant des trous noirs : trois satellites reliés par des lasers écoutent deux trous noirs qui dansent et font onduler l'espace. */
import { BoxGeometry, CylinderGeometry, Group, IcosahedronGeometry, TorusGeometry, Vector3, type Mesh } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, metal, segments, tige } from '../outils';

const oreilleEspace: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  const clair = metal(PALETTE.texte, { metalness: 0.5, roughness: 0.3 });
  const laser = lueur(PALETTE.indice, 1.4);
  const onde = lueur('#c9b3ff', 1, { transparent: true, opacity: 0.7 });

  const Y = 0.95;
  const R = 0.48;
  maillage(new CylinderGeometry(0.34, 0.4, 0.07, segments(c, 16, 6)), socle, racine, 0, 0.035, 0);
  tige(new Vector3(0, 0.07, 0), new Vector3(0, Y - R, 0), 0.03, socle, racine);
  maillage(new TorusGeometry(R, 0.012, 4, segments(c, 48, 16)), socle, racine, 0, Y, 0);

  // Le triangle des trois satellites, qui tourne sur son orbite.
  const triangle = new Group();
  triangle.position.y = Y;
  racine.add(triangle);
  const coins = [0, 1, 2].map((i) => {
    const a = Math.PI / 2 + (i * Math.PI * 2) / 3;
    return new Vector3(Math.cos(a) * R, Math.sin(a) * R, 0);
  });
  const f = segments(c, 8, 6);
  for (const p of coins) {
    const sat = new Group();
    sat.position.copy(p);
    triangle.add(sat);
    maillage(new CylinderGeometry(0.055, 0.055, 0.06, f), clair, sat).rotation.x = Math.PI / 2;
    maillage(new BoxGeometry(0.2, 0.05, 0.008), clair, sat);
    maillage(new IcosahedronGeometry(0.02, 0), laser, sat, 0, 0, 0.035);
  }
  coins.forEach((p, i) => tige(p, coins[(i + 1) % 3]!, 0.006, laser, triangle, 4));

  // Deux trous noirs en orbite serrée, ceinturés de lumière.
  const couple = new Group();
  couple.position.y = Y;
  racine.add(couple);
  for (const s of [-1, 1]) {
    maillage(new IcosahedronGeometry(0.05, 1), socle, couple, s * 0.1, 0, 0);
    maillage(new TorusGeometry(0.08, 0.01, 3, segments(c, 16, 8)), onde, couple, s * 0.1, 0, 0).rotation.x = 1.2;
  }

  // Ondes gravitationnelles : des anneaux qui s'élargissent depuis le couple.
  const ondes: Mesh[] = [0, 1, 2].map(() => maillage(new TorusGeometry(0.4, 0.008, 3, segments(c, 40, 14)), onde, racine, 0, Y, 0));

  animer(racine, (s) => {
    triangle.rotation.z = s * 0.15;
    couple.rotation.z = s * 2;
    ondes.forEach((o, i) => o.scale.setScalar(0.25 + ((s * 0.4 + i / 3) % 1) * 0.75));
    onde.opacity = 0.5 + Math.sin(s * 3) * 0.2;
  });
  return racine;
};

export default oreilleEspace;
