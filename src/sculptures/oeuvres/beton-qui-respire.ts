/** Le béton qui respire : un immeuble en béton clair qui aspire en spirale les bulles de carbone de l'air. */
import { BoxGeometry, CylinderGeometry, Group, IcosahedronGeometry } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, segments } from '../outils';

const betonQuiRespire: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle);
  const beton = matiere(PALETTE.texteDoux, { roughness: 0.85, metalness: 0 });
  const fenetre = lueur(PALETTE.souvenir, 0.8);
  const carbone = lueur('#c9b3ff', 0.7);

  maillage(new CylinderGeometry(0.42, 0.48, 0.07, segments(c, 16, 6)), socle, racine, 0, 0.035, 0);

  // L'immeuble : des étages en béton, ses fenêtres cyan.
  const etages = 6;
  const hEtage = 0.15;
  const L = 0.44;
  const P = 0.34;
  for (let k = 0; k < etages; k++) {
    const y = 0.07 + k * hEtage;
    maillage(new BoxGeometry(L, hEtage - 0.02, P), beton, racine, 0, y + (hEtage - 0.02) / 2, 0);
    maillage(new BoxGeometry(L + 0.04, 0.02, P + 0.04), beton, racine, 0, y + hEtage - 0.01, 0);
    for (let f = 0; f < 3; f++) {
      const x = -0.13 + f * 0.13;
      maillage(new BoxGeometry(0.08, 0.07, 0.01), fenetre, racine, x, y + 0.065, P / 2 + 0.005);
      maillage(new BoxGeometry(0.01, 0.07, 0.06), fenetre, racine, L / 2 + 0.005, y + 0.065, -0.1 + f * 0.1);
    }
  }
  const toit = 0.07 + etages * hEtage;
  maillage(new BoxGeometry(0.16, 0.08, 0.12), beton, racine, 0.08, toit + 0.04, -0.04);

  // Bulles de carbone qui s'enroulent vers les murs et s'y fondent.
  const bulle = new IcosahedronGeometry(0.05, 0);
  const n = segments(c, 14, 7);
  const bulles = Array.from({ length: n }, (_, i) => ({
    m: maillage(bulle, carbone, racine),
    phase: i / n,
    vitesse: 0.12 + c.aleatoire() * 0.06,
    hauteur: 0.25 + c.aleatoire() * 0.95,
  }));

  animer(racine, (s) => {
    for (const b of bulles) {
      const k = (s * b.vitesse + b.phase) % 1;
      const r = 0.5 - k * 0.22;
      const a = b.phase * Math.PI * 2 + k * 2.4;
      b.m.position.set(Math.cos(a) * r, b.hauteur + Math.sin(k * Math.PI) * 0.06, Math.sin(a) * r);
      b.m.scale.setScalar(1 - k * 0.8);
    }
  });
  return racine;
};

export default betonQuiRespire;
