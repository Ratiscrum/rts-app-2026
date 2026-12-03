/** Rendre la vue : un grand œil qui cligne et s'ouvre, soigné par une seule injection. */
import { ConeGeometry, CylinderGeometry, Group, OctahedronGeometry, SphereGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, segments, tige } from '../outils';

const HAUT = new Vector3(0, 1, 0);

const rendreLaVue: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  const blanc = matiere(PALETTE.texte, { roughness: 0.35 });
  const iris = lueur(PALETTE.souvenir, 0.8);
  const paupiere = matiere('#c9b3ff', { roughness: 0.4 });

  maillage(new CylinderGeometry(0.4, 0.46, 0.07, segments(c, 16, 6)), socle, racine, 0, 0.035, 0);
  tige(new Vector3(0, 0.07, 0), new Vector3(0, 0.6, 0), 0.03, socle, racine);

  // L'œil : globe blanc, iris cyan et pupille tournés vers le visiteur.
  const R = 0.3;
  const oeil = new Group();
  oeil.position.set(0, 0.88, 0);
  racine.add(oeil);
  const n = segments(c, 20, 10);
  maillage(new SphereGeometry(R, n, Math.round(n * 0.7)), blanc, oeil);
  maillage(new SphereGeometry(R * 1.01, n, 4, 0, Math.PI * 2, 0, 0.6), iris, oeil).rotation.x = Math.PI / 2;
  maillage(new SphereGeometry(R * 1.02, n, 3, 0, Math.PI * 2, 0, 0.27), socle, oeil).rotation.x = Math.PI / 2;

  // Paupières : deux coques qui se referment au clignement.
  const haut = maillage(new SphereGeometry(R * 1.07, n, 5, 0, Math.PI * 2, 0, Math.PI / 2), paupiere, oeil);
  const bas = maillage(new SphereGeometry(R * 1.07, n, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), paupiere, oeil);
  // Cils sur le bord de la paupière du haut.
  for (let i = 0; i < 5; i++) {
    const a = -0.9 + i * 0.45;
    const d = new Vector3(Math.sin(a), 0.5, Math.cos(a)).normalize();
    const cil = maillage(new ConeGeometry(0.012, 0.09, 3), paupiere, haut, Math.sin(a) * R * 1.07, 0, Math.cos(a) * R * 1.07);
    cil.position.addScaledVector(d, 0.04);
    cil.quaternion.setFromUnitVectors(HAUT, d);
  }

  // La seringue, aiguille pointée vers l'œil.
  const seringue = new Group();
  seringue.position.set(0.38, 0.42, 0.18);
  seringue.rotation.z = 0.75;
  racine.add(seringue);
  const f = segments(c, 10, 6);
  maillage(new CylinderGeometry(0.04, 0.04, 0.22, f), iris, seringue, 0, 0, 0);
  maillage(new CylinderGeometry(0.06, 0.06, 0.015, f), blanc, seringue, 0, -0.11, 0);
  maillage(new CylinderGeometry(0.012, 0.012, 0.1, 5), blanc, seringue, 0, -0.16, 0);
  maillage(new CylinderGeometry(0.045, 0.045, 0.015, f), blanc, seringue, 0, -0.21, 0);
  maillage(new ConeGeometry(0.04, 0.05, f), blanc, seringue, 0, 0.135, 0);
  maillage(new CylinderGeometry(0.005, 0.005, 0.14, 4), blanc, seringue, 0, 0.23, 0);
  const goutte = maillage(new OctahedronGeometry(0.025, 0), iris, seringue);

  animer(racine, (s) => {
    const k = s % 4;
    const ferme = k < 0.3 ? Math.sin((k / 0.3) * Math.PI) : 0;
    haut.rotation.x = -0.95 * (1 - ferme);
    bas.rotation.x = 0.95 * (1 - ferme);
    const g = (s * 0.5) % 1;
    goutte.position.y = 0.3 + g * 0.12;
    goutte.scale.setScalar(1 - g * 0.6);
  });
  return racine;
};

export default rendreLaVue;
