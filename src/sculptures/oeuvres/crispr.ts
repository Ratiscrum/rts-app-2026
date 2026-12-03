/** Les ciseaux génétiques CRISPR : une double hélice d'ADN qu'une paire de ciseaux coupe à l'endroit voulu. */
import { ConeGeometry, CylinderGeometry, Group, OctahedronGeometry, TorusGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, metal, segments, tige } from '../outils';

const AXE = -0.14;
const RAYON = 0.17;
const BAS = 0.16;
const HAUT = 1.46;
const COUPE = 0.8;

const crispr: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  const or = metal(PALETTE.reussite, { metalness: 0.6, roughness: 0.3 });
  const clair = metal(PALETTE.texte, { metalness: 0.55, roughness: 0.3 });
  const eclat = lueur(PALETTE.indice, 1);

  maillage(new CylinderGeometry(0.46, 0.52, 0.07, segments(c, 16, 6)), socle, racine, 0, 0.035, 0);
  tige(new Vector3(AXE, 0.07, 0), new Vector3(AXE, BAS, 0), 0.03, socle, racine, 6);

  // Double hélice : deux brins et des barreaux, coupée net au milieu.
  const n = segments(c, 28, 14);
  const depart = c.aleatoire() * Math.PI * 2;
  const point = (i: number, brin: number): Vector3 => {
    const a = depart + (i / (n - 1)) * Math.PI * 4 + brin * Math.PI;
    return new Vector3(AXE + Math.cos(a) * RAYON, BAS + (i / (n - 1)) * (HAUT - BAS), Math.sin(a) * RAYON);
  };
  const coupe = Math.floor(((COUPE - BAS) / (HAUT - BAS)) * (n - 1));
  for (let i = 0; i < n; i++) {
    const a = point(i, 0);
    const b = point(i, 1);
    if (i < n - 1 && i !== coupe) {
      tige(a, point(i + 1, 0), 0.02, or, racine, 5);
      tige(b, point(i + 1, 1), 0.02, clair, racine, 5);
    }
    if (i % 2 === 0 && i !== coupe && i !== coupe + 1) tige(a, b, 0.012, eclat, racine, 4);
  }
  const etincelle = maillage(new OctahedronGeometry(0.05, 0), eclat, racine, AXE, COUPE, 0);

  // Ciseaux : deux lames qui pivotent autour d'une vis.
  const ciseaux = new Group();
  ciseaux.position.set(0.28, COUPE, 0.18);
  racine.add(ciseaux);
  maillage(new CylinderGeometry(0.02, 0.02, 0.05, 6), or, ciseaux).rotation.x = Math.PI / 2;
  const lames = [1, -1].map((sens) => {
    const lame = new Group();
    ciseaux.add(lame);
    const tranchant = maillage(new ConeGeometry(0.035, 0.34, 4), clair, lame, -0.17, 0, sens * 0.01);
    tranchant.rotation.z = Math.PI / 2;
    tranchant.scale.z = 0.4;
    tige(new Vector3(0, 0, 0), new Vector3(0.14, -sens * 0.05, 0), 0.014, clair, lame, 5);
    maillage(new TorusGeometry(0.05, 0.014, 3, segments(c, 10, 6)), or, lame, 0.19, -sens * 0.07, 0);
    return { lame, sens };
  });

  animer(racine, (s) => {
    const ouverture = 0.08 + 0.22 * (0.5 + 0.5 * Math.sin(s * 2));
    lames.forEach(({ lame, sens }) => (lame.rotation.z = sens * ouverture));
    etincelle.scale.setScalar(0.6 + 0.6 * (0.5 - 0.5 * Math.sin(s * 2)));
    etincelle.rotation.y = s * 2;
  });
  return racine;
};

export default crispr;
