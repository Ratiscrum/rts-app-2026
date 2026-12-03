/** Les vaccins à ARN messager : une seringue dressée, autour de laquelle s'enroule un brin d'ARN aux bases lumineuses. */
import { CylinderGeometry, Group, IcosahedronGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, segments, tige } from '../outils';

const vaccinsArnm: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  const or = metal(PALETTE.reussite, { metalness: 0.55 });
  const verre = matiere(PALETTE.texte, { transparent: true, opacity: 0.4, roughness: 0.1 });
  const dose = lueur(PALETTE.souvenir, 0.9);
  const tour = segments(c, 16, 8);

  maillage(new CylinderGeometry(0.44, 0.5, 0.07, segments(c, 20, 8)), socle, racine, 0, 0.035, 0);

  // La seringue, légèrement penchée, aiguille vers le haut.
  const seringue = new Group();
  seringue.position.set(-0.04, 0.1, 0);
  seringue.rotation.z = -0.22;
  racine.add(seringue);
  maillage(new CylinderGeometry(0.1, 0.1, 0.025, tour), or, seringue, 0, 0.012, 0);
  maillage(new CylinderGeometry(0.025, 0.025, 0.3, 6), or, seringue, 0, 0.17, 0);
  maillage(new CylinderGeometry(0.095, 0.095, 0.04, tour), or, seringue, 0, 0.32, 0);
  maillage(new CylinderGeometry(0.11, 0.11, 0.7, tour, 1, true), verre, seringue, 0, 0.6, 0);
  maillage(new CylinderGeometry(0.15, 0.15, 0.025, tour), or, seringue, 0, 0.26, 0);
  maillage(new CylinderGeometry(0.092, 0.092, 0.6, tour), dose, seringue, 0, 0.64, 0);
  maillage(new CylinderGeometry(0.03, 0.11, 0.1, tour), or, seringue, 0, 1.0, 0);
  tige(new Vector3(0, 1.05, 0), new Vector3(0, 1.38, 0), 0.008, or, seringue, 4);

  // Le brin d'ARN : un ruban de perles dorées et de bases cyan tournées vers l'extérieur.
  const brin = new Group();
  racine.add(brin);
  const n = c.leger ? 24 : 40;
  const perle = new IcosahedronGeometry(0.028, 0);
  const depart = c.aleatoire() * Math.PI * 2;
  let precedent: Vector3 | null = null;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const a = depart + t * Math.PI * 5;
    const r = 0.3 + Math.sin(t * 9) * 0.03;
    const p = new Vector3(Math.cos(a) * r, 0.2 + t * 1.15, Math.sin(a) * r);
    maillage(perle, or, brin, p.x, p.y, p.z);
    if (precedent) tige(precedent, p, 0.01, or, brin, 4);
    if (i % 2 === 0) tige(p, new Vector3(Math.cos(a) * (r + 0.08), p.y, Math.sin(a) * (r + 0.08)), 0.012, dose, brin, 4);
    precedent = p;
  }

  animer(racine, (s) => {
    brin.rotation.y = s * 0.4;
    dose.emissiveIntensity = 0.7 + Math.sin(s * 2) * 0.35;
  });
  return racine;
};

export default vaccinsArnm;
