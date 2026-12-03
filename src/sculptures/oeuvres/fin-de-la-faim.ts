/** La faim vaincue : un grand bol de soupe fumante devant une gerbe de blé doré. */
import { CircleGeometry, CylinderGeometry, Group, IcosahedronGeometry, LatheGeometry, Vector2, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, metal, segments, tige } from '../outils';

/** Profil du bol : pied, flanc extérieur, lèvre, puis l'intérieur. */
const BOL = [
  [0, 0],
  [0.14, 0],
  [0.15, 0.04],
  [0.13, 0.06],
  [0.22, 0.09],
  [0.31, 0.15],
  [0.38, 0.22],
  [0.42, 0.3],
  [0.43, 0.35],
  [0.4, 0.35],
  [0.38, 0.29],
  [0.31, 0.21],
  [0.2, 0.16],
  [0, 0.14],
].map(([x, y]) => new Vector2(x, y));

const finDeLaFaim: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  const bol = metal(PALETTE.souvenir, { metalness: 0.3, roughness: 0.4 });
  const dore = lueur(PALETTE.reussite, 0.7);
  const vapeur = lueur(PALETTE.texte, 1, { transparent: true, opacity: 0.85 });

  maillage(new CylinderGeometry(0.46, 0.52, 0.07, segments(c, 20, 8)), socle, racine, 0, 0.035, 0);

  // La gerbe de blé, en éventail derrière le bol.
  const grain = new IcosahedronGeometry(0.022, 0);
  const epis = 5;
  for (let i = 0; i < epis; i++) {
    const t = i / (epis - 1) - 0.5;
    const pied = new Vector3(t * 0.2, 0.3, -0.22);
    const haut = new Vector3(t * 0.75, 0.85 + (0.5 - Math.abs(t)) * 0.2 + c.aleatoire() * 0.05, -0.3);
    tige(pied, haut, 0.008, dore, racine, 4);
    const d = haut.clone().sub(pied).normalize();
    for (let k = 0; k < 4; k++) {
      for (const s of [-1, 1]) {
        const p = haut.clone().addScaledVector(d, k * 0.045 + 0.02);
        const m = maillage(grain, dore, racine, p.x + s * 0.018, p.y, p.z);
        m.scale.set(0.8, 1.6, 0.8);
        m.rotation.z = -s * 0.4 - Math.atan2(d.x, d.y);
      }
    }
  }

  // Le bol, posé sur le socle, plein de soupe dorée.
  const n = segments(c, 24, 10);
  const Y = 0.07;
  maillage(new LatheGeometry(BOL, n), bol, racine, 0, Y, 0);
  maillage(new CircleGeometry(0.37, n), dore, racine, 0, Y + 0.29, 0).rotation.x = -Math.PI / 2;
  const morceaux = [0, 1, 2, 3, 4].map((i) => {
    const a = (i / 5) * Math.PI * 2 + c.aleatoire();
    const r = 0.1 + c.aleatoire() * 0.18;
    return maillage(new IcosahedronGeometry(0.035, 0), bol, racine, Math.cos(a) * r, Y + 0.3, Math.sin(a) * r);
  });

  // La vapeur : trois volutes de bouffées qui montent et s'effacent.
  const bouffee = new IcosahedronGeometry(0.045, c.leger ? 0 : 1);
  const volutes = [-0.14, 0.02, 0.16].map((x0, i) => ({
    x0,
    i,
    bouffees: [0, 1, 2, 3].map(() => maillage(bouffee, vapeur, racine)),
  }));

  animer(racine, (s) => {
    for (const v of volutes) {
      v.bouffees.forEach((b, j) => {
        const k = (s * 0.25 + j / 4 + v.i * 0.3) % 1;
        b.position.set(v.x0 + Math.sin(k * 6 + v.i * 2) * 0.06, 0.42 + k * 0.9, Math.cos(k * 5 + v.i) * 0.04);
        b.scale.setScalar(0.2 + Math.sin(k * Math.PI) * 0.8);
      });
    }
    morceaux.forEach((m, i) => (m.position.y = Y + 0.3 + Math.sin(s * 2 + i) * 0.01));
  });
  return racine;
};

export default finDeLaFaim;
