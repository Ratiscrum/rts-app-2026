/** Philae se pose sur une comète : le petit robot doré, posé sur ses trois pattes au sommet d'une comète à deux lobes, survolé par Rosetta. */
import { BoxGeometry, ConeGeometry, CylinderGeometry, Group, IcosahedronGeometry, OctahedronGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, segments, tige } from '../outils';

const philae: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  const roche = matiere(PALETTE.texteDoux, { roughness: 0.85 });
  const or = metal(PALETTE.reussite, { metalness: 0.65, roughness: 0.3 });
  const panneau = lueur(PALETTE.souvenir, 0.7);

  maillage(new CylinderGeometry(0.42, 0.48, 0.07, segments(c, 16, 6)), socle, racine, 0, 0.035, 0);
  tige(new Vector3(0, 0.07, 0), new Vector3(-0.08, 0.2, 0), 0.04, socle, racine, 6);

  // Comète : deux lobes bosselés (déformation qui ne dépend que de la position : pas de fissure).
  const lobe = (rayon: number, p1: number, p2: number): IcosahedronGeometry => {
    const g = new IcosahedronGeometry(rayon, c.leger ? 1 : 2);
    const pos = g.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const v = new Vector3().fromBufferAttribute(pos, i);
      const u = v.clone().divideScalar(rayon);
      v.multiplyScalar(1 + 0.12 * Math.sin(u.x * 3.1 + p1) * Math.sin(u.y * 2.7 + p2) + 0.05 * Math.sin(u.z * 5 + p1));
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    return g;
  };
  const p = [0, 1, 2, 3].map(() => c.aleatoire() * 6);
  maillage(lobe(0.3, p[0]!, p[1]!), roche, racine, -0.12, 0.42, 0).scale.set(1.15, 0.85, 0.95);
  maillage(lobe(0.21, p[2]!, p[3]!), roche, racine, 0.2, 0.67, 0.02);

  // Philae : corps hexagonal doré, toit de cellules solaires, trois pattes, antenne.
  const robot = new Group();
  robot.position.set(0.22, 0.9, 0.02);
  robot.rotation.z = -0.2;
  racine.add(robot);
  maillage(new CylinderGeometry(0.08, 0.08, 0.09, 6), or, robot, 0, 0.06, 0);
  maillage(new CylinderGeometry(0.085, 0.085, 0.012, 6), panneau, robot, 0, 0.11, 0);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + 0.5;
    tige(new Vector3(Math.cos(a) * 0.05, 0.03, Math.sin(a) * 0.05), new Vector3(Math.cos(a) * 0.14, -0.05, Math.sin(a) * 0.14), 0.01, or, robot, 4);
  }
  tige(new Vector3(0.03, 0.11, 0), new Vector3(0.06, 0.2, 0), 0.006, or, robot, 4);

  // Rosetta en orbite : corps doré et deux longues ailes solaires.
  const orbite = new Group();
  orbite.position.y = 1.36;
  racine.add(orbite);
  const sonde = new Group();
  sonde.position.x = 0.3;
  orbite.add(sonde);
  maillage(new BoxGeometry(0.08, 0.08, 0.08), or, sonde);
  maillage(new BoxGeometry(0.03, 0.006, 0.34), panneau, sonde);
  maillage(new ConeGeometry(0.04, 0.03, 8), roche, sonde, 0, -0.055, 0).rotation.x = Math.PI;

  // Jets de gaz qui s'échappent du gros lobe.
  const jet = new OctahedronGeometry(0.025, 0);
  const jets = [0, 1, 2, 3, 4].map(() => ({ m: maillage(jet, panneau, racine), phase: c.aleatoire(), d: c.aleatoire() * 0.2 - 0.1 }));

  animer(racine, (s) => {
    orbite.rotation.y = s * 0.5;
    sonde.rotation.y = -s * 0.5;
    jets.forEach((j) => {
      const k = (s * 0.3 + j.phase) % 1;
      j.m.position.set(-0.34 - k * 0.12, 0.55 + k * 0.6, j.d);
      j.m.scale.setScalar(1.2 - k);
    });
  });
  return racine;
};

export default philae;
