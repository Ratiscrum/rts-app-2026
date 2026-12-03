/** Le boson de Higgs : les anneaux d'un détecteur du CERN et, en leur cœur, une collision qui projette des gerbes de particules. */
import { BoxGeometry, CylinderGeometry, Group, IcosahedronGeometry, OctahedronGeometry, TorusGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, metal, segments, tige } from '../outils';

const CENTRE = 0.82;

const bosonDeHiggs: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  const or = metal(PALETTE.reussite, { metalness: 0.6, roughness: 0.3 });
  const traces = lueur(PALETTE.souvenir, 0.9);
  const photon = lueur(PALETTE.reussite, 1.2);

  maillage(new CylinderGeometry(0.42, 0.48, 0.07, segments(c, 16, 6)), socle, racine, 0, 0.035, 0);
  for (const x of [-0.2, 0.2]) tige(new Vector3(x * 1.3, 0.07, 0), new Vector3(x, CENTRE - 0.49, -0.06), 0.03, socle, racine, 6);

  // Détecteur : anneaux octogonaux concentriques, rayons, et un second anneau extérieur en profondeur.
  const detecteur = new Group();
  detecteur.position.y = CENTRE;
  racine.add(detecteur);
  for (const r of [0.52, 0.38, 0.24]) maillage(new TorusGeometry(r, 0.024, 4, 8), or, detecteur);
  maillage(new TorusGeometry(0.52, 0.02, 4, 8), or, detecteur, 0, 0, -0.16);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const rayon = maillage(new BoxGeometry(0.28, 0.018, 0.04), or, detecteur, Math.cos(a) * 0.38, Math.sin(a) * 0.38, 0);
    rayon.rotation.z = a;
    tige(new Vector3(Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0), new Vector3(Math.cos(a) * 0.5, Math.sin(a) * 0.5, -0.16), 0.012, or, detecteur, 4);
  }

  // Collision : gerbe de traces cyan et deux photons dorés dos à dos.
  const gerbe = new Group();
  detecteur.add(gerbe);
  const nb = segments(c, 16, 8);
  for (let i = 0; i < nb; i++) {
    const a = c.aleatoire() * Math.PI * 2;
    const l = 0.15 + c.aleatoire() * 0.25;
    const fin = new Vector3(Math.cos(a), Math.sin(a), (c.aleatoire() - 0.5) * 0.6).normalize().multiplyScalar(l);
    tige(new Vector3(), fin, 0.007, traces, gerbe, 4);
  }
  const angle = c.aleatoire() * Math.PI;
  for (const sens of [1, -1]) {
    const fin = new Vector3(Math.cos(angle) * sens * 0.47, Math.sin(angle) * sens * 0.47, 0.1 * sens);
    tige(new Vector3(), fin, 0.014, photon, gerbe, 5);
    maillage(new OctahedronGeometry(0.035, 0), photon, gerbe, fin.x, fin.y, fin.z);
  }
  const coeur = maillage(new IcosahedronGeometry(0.06, 1), photon, detecteur);

  animer(racine, (s) => {
    const k = (s * 0.45) % 1;
    gerbe.scale.setScalar(0.1 + 0.9 * Math.min(1, k * 2.5));
    gerbe.visible = k < 0.85;
    coeur.scale.setScalar(1 + 0.4 * Math.max(0, 1 - k * 4));
    coeur.rotation.y = s;
  });
  return racine;
};

export default bosonDeHiggs;
