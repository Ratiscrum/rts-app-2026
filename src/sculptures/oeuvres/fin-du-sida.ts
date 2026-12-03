/** La fin du sida : le ruban rose de la lutte contre le sida, dressé et apaisé, croisé par la seringue de l'injection unique qui le protège. */
import { CatmullRomCurve3, CylinderGeometry, Group, IcosahedronGeometry, TorusGeometry, TubeGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, segments, tige } from '../outils';

const finDuSida: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle);
  const ruban = matiere('#ff9de2', { emissive: '#ff9de2', emissiveIntensity: 0.3 });
  const verre = metal(PALETTE.texte, { metalness: 0.3, roughness: 0.2 });
  const dose = lueur(PALETTE.souvenir, 1.1);

  maillage(new CylinderGeometry(0.36, 0.42, 0.07, segments(c, 16, 6)), socle, racine, 0, 0.035, 0);
  const halo = maillage(new TorusGeometry(0.34, 0.015, 3, segments(c, 32, 12)), dose, racine, 0, 0.075, 0);
  halo.rotation.x = Math.PI / 2;

  // Le ruban : une boucle en haut, deux pans qui se croisent et retombent.
  const points = [
    [-0.3, 0.12],
    [-0.12, 0.5],
    [0.08, 0.9],
    [0.17, 1.15],
    [0.12, 1.33],
    [0.0, 1.4],
    [-0.12, 1.33],
    [-0.17, 1.15],
    [-0.08, 0.9],
    [0.12, 0.5],
    [0.3, 0.12],
  ].map(([x, y], i) => new Vector3(x, y, Math.sin((i / 10) * Math.PI * 2) * 0.04));
  const courbe = new CatmullRomCurve3(points);
  const geometrie = new TubeGeometry(courbe, segments(c, 60, 28), 0.065, 4, false);
  const ensemble = new Group();
  racine.add(ensemble);
  maillage(geometrie, ruban, ensemble).scale.z = 0.35;

  // La seringue, en diagonale devant le ruban.
  const seringue = new Group();
  seringue.position.set(0.02, 0.7, 0.14);
  seringue.rotation.z = -0.9;
  racine.add(seringue);
  maillage(new CylinderGeometry(0.05, 0.05, 0.42, segments(c, 10, 6), 1, true), verre, seringue);
  const liquide = maillage(new CylinderGeometry(0.04, 0.04, 1, segments(c, 10, 6)), dose, seringue);
  maillage(new CylinderGeometry(0.05, 0.02, 0.05, segments(c, 10, 6)), verre, seringue, 0, -0.235, 0);
  tige(new Vector3(0, -0.26, 0), new Vector3(0, -0.4, 0), 0.006, verre, seringue, 4);
  maillage(new CylinderGeometry(0.08, 0.08, 0.015, segments(c, 10, 6)), verre, seringue, 0, 0.215, 0);
  const piston = new Group();
  seringue.add(piston);
  tige(new Vector3(0, 0, 0), new Vector3(0, 0.2, 0), 0.012, verre, piston, 4);
  maillage(new CylinderGeometry(0.06, 0.06, 0.015, segments(c, 10, 6)), verre, piston, 0, 0.2, 0);

  // Petites étincelles de protection autour.
  const eclat = new IcosahedronGeometry(0.025, 0);
  const etincelles = [0, 1, 2, 3, 4].map((i) => ({ m: maillage(eclat, dose, racine), phase: (i / 5) * Math.PI * 2, h: 0.4 + c.aleatoire() * 0.8 }));

  animer(racine, (s) => {
    ensemble.rotation.y = Math.sin(s * 0.5) * 0.3;
    const k = 0.5 + Math.sin(s * 1.2) * 0.5;
    const niveau = 0.36 - k * 0.24;
    liquide.scale.y = niveau;
    liquide.position.y = -0.2 + niveau / 2;
    piston.position.y = -0.2 + niveau + 0.01;
    for (const e of etincelles) {
      const a = e.phase + s * 0.6;
      e.m.position.set(Math.cos(a) * 0.4, e.h + Math.sin(s * 2 + e.phase) * 0.05, Math.sin(a) * 0.4);
    }
  });
  return racine;
};

export default finDuSida;
