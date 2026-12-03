/** L'amendement de Kigali : un climatiseur souffle un air frais sous un grand flocon doré, tandis que des molécules de HFC s'élèvent et s'effacent. */
import { BoxGeometry, CylinderGeometry, Group, IcosahedronGeometry, OctahedronGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, segments, tige } from '../outils';

const TETRAEDRE = [new Vector3(1, 1, 1), new Vector3(-1, -1, 1), new Vector3(-1, 1, -1), new Vector3(1, -1, -1)].map((v) => v.normalize().multiplyScalar(0.065));

const kigali: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  const clair = matiere(PALETTE.texte, { roughness: 0.4 });
  const or = metal(PALETTE.reussite, { metalness: 0.6, roughness: 0.3 });
  const frais = lueur(PALETTE.souvenir, 0.9);

  maillage(new CylinderGeometry(0.46, 0.52, 0.07, segments(c, 16, 6)), socle, racine, 0, 0.035, 0);
  for (const x of [-0.3, 0.3]) tige(new Vector3(x, 0.07, -0.02), new Vector3(x, 0.24, -0.02), 0.025, socle, racine, 6);

  // Climatiseur : caisson, volets dorés, voyant.
  const clim = new Group();
  clim.position.set(0, 0.38, 0);
  racine.add(clim);
  maillage(new BoxGeometry(0.9, 0.28, 0.24), clair, clim);
  maillage(new BoxGeometry(0.9, 0.03, 0.245), or, clim, 0, 0.1, 0);
  for (let i = 0; i < 3; i++) maillage(new BoxGeometry(0.78, 0.012, 0.04), or, clim, 0, -0.06 - i * 0.025, 0.12).rotation.x = 0.6;
  maillage(new BoxGeometry(0.05, 0.02, 0.01), frais, clim, 0.34, 0.04, 0.122);

  // Air frais qui sort des volets.
  const souffle = new OctahedronGeometry(0.022, 0);
  const brins = [0, 1, 2, 3, 4].map((i) => ({ m: maillage(souffle, frais, racine), x: -0.32 + i * 0.16, phase: c.aleatoire() }));

  // Grand flocon doré.
  const flocon = new Group();
  flocon.position.set(0, 1.08, 0);
  racine.add(flocon);
  maillage(new CylinderGeometry(0.06, 0.06, 0.03, 6), frais, flocon).rotation.x = Math.PI / 2;
  for (let k = 0; k < 6; k++) {
    const bras = new Group();
    bras.rotation.z = (k * Math.PI) / 3;
    flocon.add(bras);
    maillage(new BoxGeometry(0.035, 0.26, 0.025), or, bras, 0, 0.17, 0);
    for (const sens of [-1, 1]) {
      maillage(new BoxGeometry(0.025, 0.09, 0.02), or, bras, sens * 0.035, 0.22, 0).rotation.z = -sens * 0.8;
    }
  }

  // Molécules de HFC qui montent et disparaissent.
  const centre = new IcosahedronGeometry(0.035, 0);
  const atome = new IcosahedronGeometry(0.024, 0);
  const molecules = [-0.42, 0.42, 0.3].map((x, i) => {
    const g = new Group();
    racine.add(g);
    maillage(centre, or, g);
    TETRAEDRE.forEach((v) => maillage(atome, clair, g, v.x, v.y, v.z));
    return { g, x, z: i === 2 ? -0.38 : 0.1, phase: c.aleatoire() };
  });

  animer(racine, (s) => {
    flocon.rotation.z = s * 0.3;
    brins.forEach((b) => {
      const k = (s * 0.5 + b.phase) % 1;
      b.m.position.set(b.x, 0.26 - k * 0.12, 0.16 + k * 0.3);
      b.m.scale.setScalar(1.2 - k);
    });
    molecules.forEach((m) => {
      const k = (s * 0.12 + m.phase) % 1;
      m.g.position.set(m.x, 0.62 + k * 0.82, m.z);
      m.g.scale.setScalar(Math.max(0.01, 1 - k));
      m.g.rotation.set(s, s * 0.7, 0);
    });
  });
  return racine;
};

export default kigali;
