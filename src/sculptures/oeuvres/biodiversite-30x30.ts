/** Protéger 30 % de la planète : un papillon doré veille sur un disque terrestre dont un tiers, couvert de forêt, est mis à l'abri. */
import { ConeGeometry, CylinderGeometry, DoubleSide, Group, IcosahedronGeometry, Shape, ShapeGeometry, TorusGeometry } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, peindre, segments } from '../outils';

const PART = Math.PI * 2 * 0.3;

function aile(): Shape {
  const f = new Shape();
  f.moveTo(0, 0);
  f.bezierCurveTo(0.08, 0.26, 0.34, 0.32, 0.32, 0.13);
  f.bezierCurveTo(0.3, 0.03, 0.15, 0.0, 0.05, -0.02);
  f.bezierCurveTo(0.2, -0.05, 0.24, -0.22, 0.12, -0.24);
  f.bezierCurveTo(0.05, -0.25, 0.02, -0.12, 0, 0);
  return f;
}

const biodiversite30x30: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  const peint = matiere(PALETTE.texte, { vertexColors: true, roughness: 0.55 });
  const or = lueur(PALETTE.reussite, 0.7, { side: DoubleSide, metalness: 0.3 });
  const tour = segments(c, 32, 12);

  maillage(new CylinderGeometry(0.5, 0.54, 0.07, segments(c, 24, 8)), socle, racine, 0, 0.035, 0);

  // Le disque terrestre : 70 % nu, 30 % en relief, vert, bordé de lumière.
  maillage(peindre(new CylinderGeometry(0.48, 0.48, 0.05, tour, 1, false, PART / 2, Math.PI * 2 - PART), PALETTE.texteDoux), peint, racine, 0, 0.095, 0);
  const tiers = new Group();
  racine.add(tiers);
  maillage(peindre(new CylinderGeometry(0.48, 0.48, 0.16, segments(c, 12, 5), 1, false, -PART / 2, PART), '#9be38f'), peint, tiers, 0, 0.15, 0);
  const liseret = maillage(new TorusGeometry(0.485, 0.012, 3, segments(c, 12, 5), PART), or, tiers, 0, 0.23, 0);
  liseret.rotation.set(Math.PI / 2, 0, Math.PI / 2 - PART / 2);

  // La forêt protégée.
  const sapin = peindre(new ConeGeometry(0.045, 0.16, 5), '#9be38f');
  const tronc = peindre(new CylinderGeometry(0.012, 0.012, 0.05, 4), PALETTE.socle);
  const n = c.leger ? 8 : 14;
  for (let i = 0; i < n; i++) {
    const a = (c.aleatoire() - 0.5) * PART * 0.85;
    const r = 0.14 + c.aleatoire() * 0.3;
    const h = 0.8 + c.aleatoire() * 0.6;
    const x = Math.sin(a) * r;
    const z = Math.cos(a) * r;
    maillage(tronc, peint, tiers, x, 0.255, z);
    maillage(sapin, peint, tiers, x, 0.28 + 0.08 * h, z).scale.setScalar(h);
  }
  for (let i = 0; i < 3; i++) {
    const a = PART / 2 + 0.6 + i * 1.3;
    maillage(peindre(new IcosahedronGeometry(0.035, 0), PALETTE.socle), peint, racine, Math.sin(a) * 0.3, 0.13, Math.cos(a) * 0.3);
  }

  // Le papillon : corps sombre, quatre ailes dorées qui battent.
  const papillon = new Group();
  racine.add(papillon);
  const corps = maillage(peindre(new IcosahedronGeometry(0.03, 1), PALETTE.socle), peint, papillon);
  corps.scale.set(0.7, 4, 0.7);
  maillage(peindre(new IcosahedronGeometry(0.03, 0), PALETTE.socle), peint, papillon, 0, 0.14, 0);
  const forme = new ShapeGeometry(aile(), segments(c, 8, 4));
  const ailes = [1, -1].map((cote) => {
    const pivot = new Group();
    pivot.scale.x = cote;
    papillon.add(pivot);
    maillage(forme, or, pivot, 0.01, 0.02, 0);
    return pivot;
  });

  animer(racine, (s) => {
    const battement = Math.sin(s * 5) * 0.9;
    ailes.forEach((p, i) => (p.rotation.y = (i === 0 ? 1 : -1) * battement));
    papillon.position.set(Math.sin(s * 0.5) * 0.08, 1.05 + Math.sin(s * 1.3) * 0.07, 0.05);
    papillon.rotation.y = Math.sin(s * 0.4) * 0.5;
  });
  return racine;
};

export default biodiversite30x30;
