/** La première photo d'un trou noir : l'anneau de feu autour de l'ombre de M87, relié aux radiotélescopes qui l'ont vu. */
import { ConeGeometry, CylinderGeometry, DoubleSide, Group, IcosahedronGeometry, TorusGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, metal, segments, tige } from '../outils';

const Y = 0.98;
const R = 0.3;

const trouNoir: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  const or = metal(PALETTE.reussite, { metalness: 0.55, side: DoubleSide });
  const feu = lueur('#ff8a5c', 0.9);
  const eclat = lueur(PALETTE.reussite, 1.3);

  maillage(new CylinderGeometry(0.5, 0.55, 0.07, segments(c, 24, 8)), socle, racine, 0, 0.035, 0);
  tige(new Vector3(0, 0.07, 0), new Vector3(0, Y - R - 0.06, 0), 0.03, or, racine);

  // L'anneau de lumière, son croissant plus brillant et l'ombre au centre.
  const anneau = new Group();
  anneau.position.set(0, Y, 0);
  racine.add(anneau);
  maillage(new TorusGeometry(R, 0.075, segments(c, 8, 4), segments(c, 40, 16)), feu, anneau);
  const croissant = maillage(new TorusGeometry(R, 0.085, segments(c, 8, 4), segments(c, 20, 8), Math.PI * 0.8), eclat, anneau);
  const ombre = maillage(new IcosahedronGeometry(0.23, 1), socle, anneau);
  ombre.scale.z = 0.4;
  const halo = maillage(new TorusGeometry(0.43, 0.01, 3, segments(c, 40, 16)), eclat, anneau);

  // Radiotélescopes : des paraboles tournées vers l'anneau, reliées à lui par des fils de lumière.
  const n = 5;
  const fils: Group[] = [];
  for (let i = 0; i < n; i++) {
    const a = Math.PI * (0.15 + (i / (n - 1)) * 0.7) + (c.aleatoire() - 0.5) * 0.15;
    const x = Math.cos(a) * 0.42;
    const z = Math.sin(a) * 0.3 - 0.05;
    const sommet = new Vector3(x, 0.2, z);
    tige(new Vector3(x, 0.07, z), sommet, 0.012, or, racine, 4);
    const pivot = new Group();
    pivot.position.copy(sommet);
    racine.add(pivot);
    pivot.lookAt(0, Y, 0);
    const parabole = maillage(new ConeGeometry(0.08, 0.04, segments(c, 10, 6), 1, true), or, pivot);
    parabole.rotation.x = -Math.PI / 2;
    const fil = new Group();
    racine.add(fil);
    const b = Math.PI * 1.5 + (x / 0.42) * 0.9;
    tige(sommet, new Vector3(Math.cos(b) * R, Y + Math.sin(b) * R, 0), 0.004, eclat, fil, 4);
    fils.push(fil);
  }

  animer(racine, (s) => {
    croissant.rotation.z = Math.PI * 1.1 + Math.sin(s * 0.6) * 0.3;
    halo.scale.setScalar(1 + Math.sin(s * 1.3) * 0.04);
    fils.forEach((f, i) => (f.visible = Math.floor(s * 2 + i) % 3 !== 0));
  });
  return racine;
};

export default trouNoir;
