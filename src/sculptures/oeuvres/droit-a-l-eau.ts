/** Le droit à l'eau : un robinet doré d'où tombent des gouttes lumineuses qui remplissent un verre. */
import { BoxGeometry, CylinderGeometry, DoubleSide, Group, IcosahedronGeometry, SphereGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, segments, tige } from '../outils';

const BEC = { x: 0.1, z: 0 };

const droitALEau: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  const or = metal(PALETTE.reussite, { metalness: 0.65, roughness: 0.25 });
  const verre = matiere(PALETTE.texte, { transparent: true, opacity: 0.35, side: DoubleSide, roughness: 0.1 });
  const eau = lueur(PALETTE.souvenir, 0.8);
  const tour = segments(c, 14, 7);

  maillage(new CylinderGeometry(0.46, 0.52, 0.07, segments(c, 16, 6)), socle, racine, 0, 0.035, 0);

  // Robinet : colonne, coude, bec verseur et croisillon.
  tige(new Vector3(-0.32, 0.07, BEC.z), new Vector3(-0.32, 1.05, BEC.z), 0.05, or, racine, 8);
  maillage(new IcosahedronGeometry(0.06, 1), or, racine, -0.32, 1.05, BEC.z);
  tige(new Vector3(-0.32, 1.05, BEC.z), new Vector3(BEC.x, 1.05, BEC.z), 0.045, or, racine, 8);
  maillage(new IcosahedronGeometry(0.055, 1), or, racine, BEC.x, 1.05, BEC.z);
  maillage(new CylinderGeometry(0.05, 0.06, 0.1, 8), or, racine, BEC.x, 0.98, BEC.z);
  tige(new Vector3(-0.1, 1.05, BEC.z), new Vector3(-0.1, 1.2, BEC.z), 0.02, or, racine, 6);
  const croisillon = new Group();
  croisillon.position.set(-0.1, 1.22, BEC.z);
  racine.add(croisillon);
  maillage(new BoxGeometry(0.24, 0.03, 0.03), or, croisillon);
  maillage(new BoxGeometry(0.03, 0.03, 0.24), or, croisillon);
  maillage(new IcosahedronGeometry(0.03, 0), eau, croisillon, 0, 0.03, 0);

  // Verre transparent qui se remplit.
  maillage(new CylinderGeometry(0.15, 0.12, 0.36, tour, 1, true), verre, racine, BEC.x, 0.25, BEC.z);
  maillage(new CylinderGeometry(0.12, 0.12, 0.02, tour), verre, racine, BEC.x, 0.08, BEC.z);
  const niveau = new Group();
  niveau.position.set(BEC.x, 0.09, BEC.z);
  racine.add(niveau);
  maillage(new CylinderGeometry(0.135, 0.11, 0.3, tour), eau, niveau, 0, 0.15, 0);

  // Gouttes.
  const goutte = new SphereGeometry(0.03, 6, 4);
  const gouttes = [0, 1, 2].map(() => {
    const g = maillage(goutte, eau, racine);
    g.scale.set(1, 1.4, 1);
    return g;
  });
  const phase = c.aleatoire();

  animer(racine, (s) => {
    gouttes.forEach((g, i) => {
      const k = (s * 0.9 + phase + i / 3) % 1;
      g.position.set(BEC.x, 0.88 - k * 0.5, BEC.z);
    });
    niveau.scale.y = 0.55 + 0.4 * (0.5 + 0.5 * Math.sin(s * 0.4));
    croisillon.rotation.y = Math.sin(s * 0.5) * 0.6;
  });
  return racine;
};

export default droitALEau;
