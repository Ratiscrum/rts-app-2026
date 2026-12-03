/** La bibliothèque des vaccins : une étagère de fioles d'ARN, une par famille de virus, sous un brin d'ARN qui tourne. */
import { BoxGeometry, CylinderGeometry, Group, OctahedronGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { NUANCIER_SCULPTURES, PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, peindre, segments, tige } from '../outils';

const BOUCHONS = [NUANCIER_SCULPTURES[2], NUANCIER_SCULPTURES[3], NUANCIER_SCULPTURES[4], NUANCIER_SCULPTURES[5], PALETTE.reussite];

const bibliothequeVaccins: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle);
  const clair = metal(PALETTE.texte, { metalness: 0.35, roughness: 0.4 });
  const liquide = lueur(PALETTE.souvenir, 0.8);
  const peint = matiere('#ffffff', { vertexColors: true });

  maillage(new CylinderGeometry(0.48, 0.52, 0.07, segments(c, 18, 8)), socle, racine, 0, 0.035, 0);

  // L'étagère : deux montants et trois planches.
  const L = 0.9;
  for (const s of [-1, 1]) maillage(new BoxGeometry(0.04, 1.02, 0.3), clair, racine, s * (L / 2 + 0.02), 0.58, -0.05);
  const etages = [0.1, 0.44, 0.78];
  for (const y of [...etages, 1.08]) maillage(new BoxGeometry(L + 0.08, 0.03, 0.3), clair, racine, 0, y, -0.05);
  maillage(new BoxGeometry(L, 1.0, 0.02), socle, racine, 0, 0.59, -0.19);

  // Les fioles : un liquide cyan, un bouchon de couleur par famille de virus.
  const faces = segments(c, 8, 5);
  const fiole = new CylinderGeometry(0.05, 0.05, 0.2, faces);
  const bouchons = BOUCHONS.map((couleur) => peindre(new CylinderGeometry(0.055, 0.055, 0.05, faces), couleur));
  const sorties: { m: Group; y: number; phase: number }[] = [];
  etages.forEach((y0, e) => {
    for (let i = 0; i < 5; i++) {
      const g = new Group();
      g.position.set(-0.34 + i * 0.17, y0 + 0.015, 0);
      racine.add(g);
      maillage(fiole, liquide, g, 0, 0.1, 0);
      maillage(bouchons[(i + e * 2) % 5]!, peint, g, 0, 0.225, 0);
      if ((i + e) % 3 === 0) sorties.push({ m: g, y: g.position.y, phase: c.aleatoire() * Math.PI * 2 });
    }
  });

  // Brin d'ARN en double hélice au-dessus de l'étagère.
  const brin = new Group();
  brin.position.set(0, 1.12, -0.05);
  racine.add(brin);
  const perle = new OctahedronGeometry(0.03, 0);
  const n = segments(c, 12, 6);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const a = t * Math.PI * 3;
    const y = 0.06 + t * 0.36;
    const p = new Vector3(Math.cos(a) * 0.12, y, Math.sin(a) * 0.12);
    const q = new Vector3(-p.x, y, -p.z);
    maillage(perle, liquide, brin, p.x, p.y, p.z);
    maillage(perle, clair, brin, q.x, q.y, q.z);
    if (i % 2 === 0) tige(p, q, 0.008, clair, brin, 4);
  }

  animer(racine, (s) => {
    brin.rotation.y = s * 0.7;
    for (const f of sorties) f.m.position.y = f.y + Math.max(0, Math.sin(s * 1.2 + f.phase)) * 0.04;
  });
  return racine;
};

export default bibliothequeVaccins;
