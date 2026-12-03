/** L'Inde près du pôle Sud lunaire : l'atterrisseur Vikram posé sur le sol cratérisé, le petit rover Pragyan qui en descend, la Terre au loin. */
import { BoxGeometry, ConeGeometry, CylinderGeometry, DoubleSide, Group, IcosahedronGeometry, TorusGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, segments, tige } from '../outils';

const chandrayaan3: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  const lune = matiere(PALETTE.texteDoux, { roughness: 0.85, side: DoubleSide });
  const or = metal(PALETTE.reussite, { metalness: 0.6, roughness: 0.3, side: DoubleSide });
  const panneau = lueur(PALETTE.souvenir, 0.5);

  // Le sol lunaire et ses cratères.
  maillage(new CylinderGeometry(0.5, 0.54, 0.07, segments(c, 24, 8)), socle, racine, 0, 0.035, 0);
  maillage(new CylinderGeometry(0.5, 0.5, 0.04, segments(c, 24, 8)), lune, racine, 0, 0.09, 0);
  for (let i = 0; i < 4; i++) {
    const a = c.aleatoire() * Math.PI * 2;
    const r = 0.3 + c.aleatoire() * 0.12;
    const cratere = maillage(new TorusGeometry(0.04 + c.aleatoire() * 0.03, 0.012, 3, segments(c, 10, 6)), lune, racine, Math.cos(a) * r, 0.11, Math.sin(a) * r);
    cratere.rotation.x = Math.PI / 2;
  }

  // Vikram : corps doré, quatre pattes, panneau solaire et antenne.
  const vikram = new Group();
  vikram.position.set(-0.08, 0, -0.08);
  racine.add(vikram);
  maillage(new BoxGeometry(0.4, 0.3, 0.4), or, vikram, 0, 0.5, 0);
  maillage(new ConeGeometry(0.07, 0.1, segments(c, 8, 5)), lune, vikram, 0, 0.32, 0);
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
    const pied = new Vector3(sx * 0.3, 0.13, sz * 0.3);
    tige(new Vector3(sx * 0.18, 0.4, sz * 0.18), pied, 0.016, lune, vikram, 4);
    tige(new Vector3(sx * 0.2, 0.6, sz * 0.2), pied, 0.01, lune, vikram, 4);
    maillage(new CylinderGeometry(0.05, 0.05, 0.02, 6), lune, vikram, pied.x, 0.12, pied.z);
  }
  maillage(new BoxGeometry(0.015, 0.24, 0.34), panneau, vikram, -0.21, 0.5, 0);
  tige(new Vector3(0.1, 0.65, -0.1), new Vector3(0.1, 0.86, -0.1), 0.01, lune, vikram, 4);
  const antenne = maillage(new ConeGeometry(0.08, 0.04, segments(c, 10, 6), 1, true), or, vikram, 0.1, 0.88, -0.1);
  antenne.rotation.x = Math.PI;

  // La rampe et Pragyan, le rover à six roues.
  tige(new Vector3(0.12, 0.36, 0.12), new Vector3(0.3, 0.12, 0.3), 0.02, lune, racine, 4);
  const rover = new Group();
  racine.add(rover);
  maillage(new BoxGeometry(0.14, 0.05, 0.1), or, rover, 0, 0.17, 0);
  const pv = maillage(new BoxGeometry(0.14, 0.008, 0.1), panneau, rover, -0.02, 0.22, 0);
  pv.rotation.z = 0.4;
  const roue = new CylinderGeometry(0.025, 0.025, 0.02, 6);
  for (const x of [-0.05, 0, 0.05]) {
    for (const z of [-0.06, 0.06]) maillage(roue, lune, rover, x, 0.135, z).rotation.x = Math.PI / 2;
  }

  // La Terre au-dessus de l'horizon.
  const terre = maillage(new IcosahedronGeometry(0.07, 1), panneau, racine, 0.32, 1.32, -0.15);

  animer(racine, (s) => {
    const k = (Math.sin(s * 0.5) + 1) / 2;
    rover.position.set(0.32 - k * 0.1, 0, 0.22 + k * 0.08);
    rover.rotation.y = -0.6;
    terre.rotation.y = s * 0.4;
    terre.position.y = 1.32 + Math.sin(s * 0.7) * 0.04;
  });
  return racine;
};

export default chandrayaan3;
