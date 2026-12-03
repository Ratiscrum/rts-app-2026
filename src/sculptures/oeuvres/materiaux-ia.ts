/** Les matériaux inventés par l'IA : un réseau cristallin d'atomes qui tourne autour d'un joyau inédit. */
import { CylinderGeometry, Group, IcosahedronGeometry, OctahedronGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, segments, tige } from '../outils';

const materiauxIa: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle);
  const atomeA = lueur(PALETTE.souvenir, 0.7);
  const atomeB = matiere(PALETTE.indice, { emissive: PALETTE.indice, emissiveIntensity: 0.2 });
  const joyau = lueur(PALETTE.reussite, 1, { transparent: true, opacity: 0.9 });

  maillage(new CylinderGeometry(0.4, 0.46, 0.07, segments(c, 16, 6)), socle, racine, 0, 0.035, 0);
  maillage(new CylinderGeometry(0.03, 0.06, 0.32, 6), socle, racine, 0, 0.23, 0);

  // Réseau 3 × 3 × 3 : deux sortes d'atomes en damier, reliés par des liaisons.
  const reseau = new Group();
  reseau.position.set(0, 0.84, 0);
  racine.add(reseau);
  const pas = 0.27;
  const petite = new IcosahedronGeometry(0.045, 0);
  const grande = new IcosahedronGeometry(0.065, c.leger ? 0 : 1);
  const faces = segments(c, 5, 3);
  const p = (i: number, j: number, k: number) => new Vector3((i - 1) * pas, (j - 1) * pas, (k - 1) * pas);
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++)
      for (let k = 0; k < 3; k++) {
        if (i === 1 && j === 1 && k === 1) continue;
        const v = p(i, j, k);
        const pair = (i + j + k) % 2 === 0;
        maillage(pair ? grande : petite, pair ? atomeA : atomeB, reseau, v.x, v.y, v.z);
        if (i < 2) tige(v, p(i + 1, j, k), 0.008, socle, reseau, faces);
        if (j < 2) tige(v, p(i, j + 1, k), 0.008, socle, reseau, faces);
        if (k < 2) tige(v, p(i, j, k + 1), 0.008, socle, reseau, faces);
      }

  // Au cœur, le matériau nouveau : un joyau qui palpite.
  const coeur = maillage(new OctahedronGeometry(0.1, 0), joyau, racine, 0, 0.84, 0);
  coeur.scale.y = 1.4;

  animer(racine, (s) => {
    reseau.rotation.set(Math.sin(s * 0.4) * 0.3, s * 0.35, 0);
    coeur.rotation.y = -s * 1.2;
    coeur.scale.setScalar(1 + Math.sin(s * 3) * 0.12);
    coeur.scale.y *= 1.4;
  });
  return racine;
};

export default materiauxIa;
