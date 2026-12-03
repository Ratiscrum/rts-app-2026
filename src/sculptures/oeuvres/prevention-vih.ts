/** Deux piqûres par an contre le VIH : le ruban de la lutte contre le sida, ceint d'une année lumineuse que parcourent deux seringues. */
import { BoxGeometry, CatmullRomCurve3, CylinderGeometry, Group, TorusGeometry, TubeGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, segments, tige } from '../outils';

/** Tracé du ruban noué : jambe gauche, boucle, jambe droite (z sépare les deux passages au croisement). */
const TRACE = [
  [-0.3, 0.1, 0], [-0.18, 0.36, 0.06], [-0.02, 0.62, 0.12], [0.13, 0.86, 0.06], [0.19, 1.1, 0], [0.15, 1.3, 0],
  [0, 1.4, 0], [-0.15, 1.3, 0], [-0.19, 1.1, 0], [-0.13, 0.86, -0.06], [0.02, 0.62, -0.12], [0.18, 0.36, -0.06], [0.3, 0.1, 0],
].map(([x, y, z]) => new Vector3(x, y, z));

const R = 0.45;

const preventionVih: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  const ruban = metal('#ff8a5c', { metalness: 0.35, roughness: 0.35, emissive: '#ff8a5c', emissiveIntensity: 0.2 });
  const verre = matiere(PALETTE.texte, { transparent: true, opacity: 0.5, roughness: 0.1 });
  const or = lueur(PALETTE.reussite, 0.9);

  maillage(new CylinderGeometry(0.42, 0.48, 0.07, segments(c, 20, 8)), socle, racine, 0, 0.035, 0);

  // Le ruban, un tube aplati le long du tracé.
  const geo = new TubeGeometry(new CatmullRomCurve3(TRACE), segments(c, 140, 60), 0.065, 4);
  maillage(geo, ruban, racine).scale.z = 0.35;

  // L'année : un anneau marqué de douze mois.
  const annee = new Group();
  annee.position.y = 0.72;
  annee.rotation.x = 0.25;
  racine.add(annee);
  maillage(new TorusGeometry(R, 0.008, 3, segments(c, 48, 16)), or, annee).rotation.x = Math.PI / 2;
  const mois = new BoxGeometry(0.012, 0.04, 0.012);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    maillage(mois, or, annee, Math.cos(a) * R, 0, Math.sin(a) * R);
  }

  // Les deux injections, à six mois d'écart.
  const ronde = new Group();
  annee.add(ronde);
  for (const cote of [-1, 1]) {
    const seringue = new Group();
    seringue.position.set(cote * R, 0, 0);
    seringue.rotation.x = (cote * Math.PI) / 2;
    ronde.add(seringue);
    maillage(new CylinderGeometry(0.035, 0.035, 0.16, segments(c, 8, 5), 1, true), verre, seringue);
    maillage(new CylinderGeometry(0.028, 0.028, 0.1, segments(c, 8, 5)), or, seringue, 0, 0.02, 0);
    maillage(new CylinderGeometry(0.05, 0.05, 0.01, segments(c, 8, 5)), or, seringue, 0, -0.08, 0);
    tige(new Vector3(0, 0.08, 0), new Vector3(0, 0.16, 0), 0.004, or, seringue, 3);
  }

  animer(racine, (s) => {
    ronde.rotation.y = -s * 0.5;
  });
  return racine;
};

export default preventionVih;
