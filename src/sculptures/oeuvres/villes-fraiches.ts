/** Les villes-forêts : un îlot d'immeubles cyan noyé sous les arbres, et un thermomètre dont la colonne redescend de cinq degrés. */
import { BoxGeometry, ConeGeometry, CylinderGeometry, Group, IcosahedronGeometry, SphereGeometry } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, segments } from '../outils';

const villesFraiches: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle);
  const ville = matiere(PALETTE.souvenir, { emissive: PALETTE.souvenir, emissiveIntensity: 0.15 });
  const feuillage = matiere('#9be38f', { roughness: 0.7 });
  const froid = lueur(PALETTE.texte, 0.5);

  maillage(new CylinderGeometry(0.5, 0.55, 0.07, segments(c, 18, 6)), socle, racine, 0, 0.035, 0);

  // Immeubles au fond.
  const immeubles: [number, number, number, number][] = [
    [-0.28, -0.22, 0.2, 0.62],
    [0, -0.3, 0.22, 0.88],
    [0.27, -0.2, 0.18, 0.5],
  ];
  for (const [x, z, l, h] of immeubles) {
    maillage(new BoxGeometry(l, h, l), ville, racine, x, 0.07 + h / 2, z);
    for (let k = 1; k * 0.14 < h - 0.05; k++) maillage(new BoxGeometry(l * 0.7, 0.03, 0.01), froid, racine, x, 0.07 + k * 0.14, z + l / 2 + 0.004);
  }

  // Arbres partout au pied des immeubles et sur les toits.
  const houppe = new IcosahedronGeometry(1, 0);
  const tronc = new CylinderGeometry(0.018, 0.024, 1, 5, 1);
  const arbres: Group[] = [];
  const planter = (x: number, y: number, z: number, taille: number): void => {
    const a = new Group();
    a.position.set(x, y, z);
    racine.add(a);
    maillage(tronc, socle, a, 0, taille * 0.45, 0).scale.set(taille * 3, taille * 0.9, taille * 3);
    const h = maillage(houppe, feuillage, a, 0, taille * 1.15, 0);
    h.scale.set(taille * 0.75, taille * 0.85, taille * 0.75);
    arbres.push(a);
  };
  const n = segments(c, 10, 6);
  for (let i = 0; i < n; i++) {
    const x = -0.36 + (i / (n - 1)) * 0.66 + (c.aleatoire() - 0.5) * 0.05;
    planter(x, 0.07, 0.04 + (i % 2) * 0.16 + c.aleatoire() * 0.08, 0.11 + c.aleatoire() * 0.05);
  }
  for (const [x, z, , h] of immeubles) planter(x, 0.07 + h, z, 0.08);

  // Thermomètre à droite : la colonne froide redescend.
  const thermo = new Group();
  thermo.position.set(0.43, 0.07, 0.12);
  racine.add(thermo);
  maillage(new CylinderGeometry(0.035, 0.035, 0.7, segments(c, 10, 6), 1, true), ville, thermo, 0, 0.42, 0);
  maillage(new SphereGeometry(0.06, segments(c, 10, 6), segments(c, 8, 4)), froid, thermo, 0, 0.06, 0);
  const colonne = maillage(new CylinderGeometry(0.02, 0.02, 1, 6, 1), froid, thermo, 0, 0, 0);
  maillage(new ConeGeometry(0.05, 0.08, 4), froid, thermo, 0, 0.82, 0).rotation.z = Math.PI;

  animer(racine, (s) => {
    const h = 0.55 - (0.5 + Math.sin(s * 0.8) * 0.5) * 0.3;
    colonne.scale.y = h;
    colonne.position.y = 0.08 + h / 2;
    arbres.forEach((a, i) => (a.rotation.z = Math.sin(s * 1.2 + i) * 0.04));
  });
  return racine;
};

export default villesFraiches;
