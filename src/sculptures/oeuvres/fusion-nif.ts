/** L'allumage de la fusion : des faisceaux laser convergent dans la chambre du NIF sur une capsule d'or qui s'embrase. */
import { CylinderGeometry, Group, IcosahedronGeometry, TorusGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, metal, segments, tige } from '../outils';

const Y = 0.86;
const CHAMBRE = 0.42;

const fusionNif: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  const or = metal(PALETTE.reussite, { metalness: 0.6, roughness: 0.3 });
  const laser = lueur('#c9b3ff', 1.4);
  const plasma = lueur(PALETTE.reussite, 1.8);

  maillage(new CylinderGeometry(0.4, 0.46, 0.07, segments(c, 20, 8)), socle, racine, 0, 0.035, 0);
  tige(new Vector3(0, 0.07, 0), new Vector3(0, Y - CHAMBRE, 0), 0.04, socle, racine);

  // La chambre d'expérience : une sphère de cerceaux.
  const chambre = new Group();
  chambre.position.y = Y;
  racine.add(chambre);
  for (let i = 0; i < 3; i++) {
    const m = maillage(new TorusGeometry(CHAMBRE, 0.014, 4, segments(c, 40, 16)), or, chambre);
    m.rotation.y = (i / 3) * Math.PI;
  }
  const equateur = maillage(new TorusGeometry(CHAMBRE, 0.014, 4, segments(c, 40, 16)), or, chambre);
  equateur.rotation.x = Math.PI / 2;

  // Le hohlraum : un petit cylindre d'or ajouré, tenu par un bras, avec la capsule au cœur.
  const tour = segments(c, 12, 6);
  for (const h of [-0.13, 0.13]) {
    const bague = maillage(new TorusGeometry(0.09, 0.015, 4, tour), or, chambre, 0, h, 0);
    bague.rotation.x = Math.PI / 2;
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    tige(new Vector3(Math.cos(a) * 0.09, -0.13, Math.sin(a) * 0.09), new Vector3(Math.cos(a) * 0.09, 0.13, Math.sin(a) * 0.09), 0.01, or, chambre, 4);
  }
  tige(new Vector3(-CHAMBRE, 0, 0), new Vector3(-0.09, 0, 0), 0.012, or, chambre, 4);
  const capsule = maillage(new IcosahedronGeometry(0.045, 1), plasma, chambre);
  const flash = maillage(new IcosahedronGeometry(0.1, 1), plasma, chambre);

  // Les faisceaux : deux cônes de lumière, par le haut et par le bas.
  const faisceaux = new Group();
  chambre.add(faisceaux);
  const n = segments(c, 10, 6);
  const decalage = c.aleatoire() * Math.PI;
  for (const sens of [-1, 1]) {
    for (let i = 0; i < n; i++) {
      const a = decalage + (i / n) * Math.PI * 2;
      tige(new Vector3(Math.cos(a) * 0.32, sens * 0.6, Math.sin(a) * 0.32), new Vector3(Math.cos(a) * 0.06, sens * 0.14, Math.sin(a) * 0.06), 0.009, laser, faisceaux, 4);
    }
  }

  animer(racine, (s) => {
    const k = (s * 0.3 + 0.5) % 1;
    faisceaux.visible = k < 0.6;
    const eclair = k < 0.6 ? 0 : Math.sin(((k - 0.6) / 0.4) * Math.PI);
    flash.scale.setScalar(0.2 + eclair * 1.4);
    flash.visible = eclair > 0.01;
    capsule.scale.setScalar(1 + (k < 0.6 ? k : 0.6) * 0.6);
    flash.rotation.y = s;
  });
  return racine;
};

export default fusionNif;
