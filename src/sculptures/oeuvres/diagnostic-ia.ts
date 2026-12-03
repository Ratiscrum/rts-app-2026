/** Le premier diagnostic par IA : un grand œil balayé par le viseur lumineux d'une IA, dont le petit réseau de neurones pulse au-dessus. */
import { BoxGeometry, CylinderGeometry, Group, IcosahedronGeometry, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, segments, tige } from '../outils';

const OEIL = 0.68;
const COUCHES = [3, 4, 2];

const diagnosticIa: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  const clair = matiere(PALETTE.texte, { roughness: 0.3 });
  const or = metal(PALETTE.reussite, { metalness: 0.6, roughness: 0.3 });
  const vise = lueur(PALETTE.souvenir, 1);
  const tour = segments(c, 20, 10);

  maillage(new CylinderGeometry(0.44, 0.5, 0.07, segments(c, 16, 6)), socle, racine, 0, 0.035, 0);
  tige(new Vector3(0, 0.07, 0), new Vector3(0, OEIL - 0.2, 0), 0.04, or, racine, 8);
  maillage(new TorusGeometry(0.16, 0.025, 4, tour), or, racine, 0, OEIL - 0.2, 0).rotation.x = Math.PI / 2;

  // Le globe oculaire, iris doré et pupille tournés vers le visiteur.
  const oeil = new Group();
  oeil.position.y = OEIL;
  racine.add(oeil);
  maillage(new SphereGeometry(0.27, tour, Math.round(tour * 0.7)), clair, oeil);
  maillage(new SphereGeometry(0.276, tour, 3, 0, Math.PI * 2, 0, 0.42), or, oeil).rotation.x = Math.PI / 2;
  maillage(new SphereGeometry(0.281, tour, 2, 0, Math.PI * 2, 0, 0.18), socle, oeil).rotation.x = Math.PI / 2;

  // Viseur de l'IA : quatre coins et une ligne de balayage.
  const viseur = new Group();
  viseur.position.set(0, OEIL, 0.34);
  racine.add(viseur);
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      maillage(new BoxGeometry(0.12, 0.02, 0.02), vise, viseur, sx * 0.3, sy * 0.35, 0);
      maillage(new BoxGeometry(0.02, 0.12, 0.02), vise, viseur, sx * 0.35, sy * 0.3, 0);
    }
  }
  const balayage = maillage(new BoxGeometry(0.62, 0.012, 0.012), vise, viseur);

  // Réseau de neurones au-dessus de l'œil.
  const noeud = new IcosahedronGeometry(0.035, 0);
  const couches = COUCHES.map((nb, i) =>
    Array.from({ length: nb }, (_, k) => new Vector3(-0.3 + i * 0.3, 1.3 + (k - (nb - 1) / 2) * 0.1, 0)),
  );
  for (let i = 0; i < couches.length - 1; i++) {
    for (const a of couches[i]!) for (const b of couches[i + 1]!) tige(a, b, 0.005, vise, racine, 3);
  }
  const noeuds = couches.flat().map((p) => ({ m: maillage(noeud, or, racine, p.x, p.y, p.z), phase: c.aleatoire() * 6 }));

  animer(racine, (s) => {
    balayage.position.y = Math.sin(s * 1.4) * 0.28;
    oeil.rotation.y = Math.sin(s * 0.6) * 0.25;
    noeuds.forEach((n) => n.m.scale.setScalar(1 + 0.35 * Math.max(0, Math.sin(s * 3 + n.phase))));
  });
  return racine;
};

export default diagnosticIa;
