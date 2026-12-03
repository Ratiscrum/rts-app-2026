/** Des drones livrent du sang : un drone doré survole un hôpital et lâche une poche de sang suspendue à son parachute. */
import { BoxGeometry, CylinderGeometry, Group, SphereGeometry, Vector3, type Material } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, segments, tige } from '../outils';

const croix = (materiau: Material, parent: Group, x: number, y: number, z: number, taille: number): void => {
  maillage(new BoxGeometry(taille, taille / 3, 0.012), materiau, parent, x, y, z);
  maillage(new BoxGeometry(taille / 3, taille, 0.012), materiau, parent, x, y, z);
};

const zipline: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  const or = metal(PALETTE.reussite, { metalness: 0.6, roughness: 0.3 });
  const clair = matiere(PALETTE.texte, { roughness: 0.45 });
  const sang = lueur(PALETTE.indice, 0.7);

  maillage(new CylinderGeometry(0.46, 0.52, 0.07, segments(c, 16, 6)), socle, racine, 0, 0.035, 0);

  // Petit hôpital à droite.
  maillage(new BoxGeometry(0.24, 0.18, 0.2), clair, racine, 0.32, 0.16, -0.12);
  maillage(new BoxGeometry(0.26, 0.02, 0.22), or, racine, 0.32, 0.26, -0.12);
  croix(sang, racine, 0.32, 0.17, -0.014, 0.08);

  // Drone à aile fixe et double poutre.
  const drone = new Group();
  racine.add(drone);
  maillage(new BoxGeometry(0.96, 0.026, 0.16), or, drone);
  maillage(new BoxGeometry(0.1, 0.07, 0.3), clair, drone, 0, -0.03, 0.02);
  const helices = [-0.17, 0.17].map((x) => {
    tige(new Vector3(x, -0.01, 0.12), new Vector3(x, -0.01, -0.3), 0.012, or, drone, 5);
    maillage(new BoxGeometry(0.012, 0.07, 0.05), or, drone, x, 0.03, -0.29);
    const h = new Group();
    h.position.set(x, -0.01, 0.135);
    drone.add(h);
    maillage(new BoxGeometry(0.15, 0.014, 0.004), clair, h);
    return h;
  });
  maillage(new BoxGeometry(0.4, 0.01, 0.05), or, drone, 0, 0.065, -0.29);

  // Parachute, suspentes et poche de sang marquée d'une croix.
  const colis = new Group();
  racine.add(colis);
  const voile = maillage(new SphereGeometry(0.16, segments(c, 12, 6), 4, 0, Math.PI * 2, 0, Math.PI / 2), clair, colis);
  voile.scale.y = 0.65;
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    tige(new Vector3(Math.cos(a) * 0.15, 0, Math.sin(a) * 0.15), new Vector3(0, -0.26, 0), 0.004, clair, colis, 3);
  }
  maillage(new BoxGeometry(0.1, 0.13, 0.04), sang, colis, 0, -0.33, 0);
  croix(clair, colis, 0, -0.33, 0.022, 0.06);
  const phase = c.aleatoire();

  animer(racine, (s) => {
    drone.position.set(Math.sin(s * 0.5) * 0.04, 1.2 + Math.sin(s * 1.3) * 0.02, 0);
    drone.rotation.set(0.45, 0, Math.sin(s * 0.5) * 0.05);
    helices.forEach((h, i) => (h.rotation.z = s * 14 + i));
    const k = (s * 0.18 + phase) % 1;
    colis.position.set(Math.sin(s * 1.5) * 0.06 * (1 - k), 0.92 - k * 0.45, 0.14);
    colis.rotation.z = Math.sin(s * 1.5) * 0.12 * (1 - k);
  });
  return racine;
};

export default zipline;
