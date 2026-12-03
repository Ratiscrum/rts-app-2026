/** M-Pesa : deux téléphones à touches face à face, des pièces d'or qui sautent de l'un à l'autre. */
import { BoxGeometry, CylinderGeometry, Group } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, metal, segments } from '../outils';

const mPesa: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  const coque = metal(PALETTE.texte, { metalness: 0.4, roughness: 0.45 });
  const or = metal(PALETTE.reussite, { metalness: 0.6, roughness: 0.3 });
  const ecran = lueur(PALETTE.souvenir, 0.7);

  maillage(new CylinderGeometry(0.46, 0.52, 0.07, segments(c, 16, 6)), socle, racine, 0, 0.035, 0);

  // Téléphone à touches : coque, petit écran, pavé 3 × 4, antenne.
  for (const sens of [-1, 1]) {
    const tel = new Group();
    tel.position.set(sens * 0.3, 0.07, 0);
    tel.rotation.set(0, -sens * 0.3, sens * 0.1);
    racine.add(tel);
    maillage(new BoxGeometry(0.26, 0.64, 0.09), coque, tel, 0, 0.32, 0);
    maillage(new BoxGeometry(0.2, 0.16, 0.01), ecran, tel, 0, 0.5, 0.046);
    for (const y of [0.53, 0.49, 0.45]) maillage(new BoxGeometry(0.13 - (y - 0.45) * 0.8, 0.012, 0.004), or, tel, -0.02, y, 0.052);
    maillage(new BoxGeometry(0.09, 0.035, 0.012), or, tel, 0, 0.38, 0.048);
    for (let l = 0; l < 4; l++) {
      for (let k = 0; k < 3; k++) maillage(new BoxGeometry(0.05, 0.032, 0.012), or, tel, (k - 1) * 0.07, 0.31 - l * 0.055, 0.048);
    }
    maillage(new CylinderGeometry(0.018, 0.022, 0.08, 6), coque, tel, 0.08, 0.68, 0);
  }

  // Pièces d'or en vol d'un téléphone à l'autre.
  const piece = new CylinderGeometry(0.07, 0.07, 0.016, segments(c, 14, 7));
  const pieces = [0, 1, 2].map(() => maillage(piece, or, racine));
  const nb = c.aleatoire() * 0.3;

  animer(racine, (s) => {
    pieces.forEach((p, i) => {
      const k = (s * 0.35 + nb + i / 3) % 1;
      p.position.set(-0.28 + 0.56 * k, 0.86 + Math.sin(Math.PI * k) * 0.55, 0);
      p.rotation.set(Math.PI / 2, s * 3 + i, 0);
    });
  });
  return racine;
};

export default mPesa;
