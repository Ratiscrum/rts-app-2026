/** Le tour du monde solaire : l'avion aux immenses ailes couvertes de cellules solaires survole un globe qui tourne. */
import { BoxGeometry, CylinderGeometry, Group, IcosahedronGeometry, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, segments, tige } from '../outils';

const VOL = 1.12;

const solarImpulse: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  const or = metal(PALETTE.reussite, { metalness: 0.6, roughness: 0.3 });
  const clair = matiere(PALETTE.texte);
  const cellule = lueur(PALETTE.souvenir, 0.8);
  const tour = segments(c, 20, 10);

  maillage(new CylinderGeometry(0.42, 0.48, 0.07, segments(c, 16, 6)), socle, racine, 0, 0.035, 0);
  maillage(new CylinderGeometry(0.06, 0.12, 0.1, 8), socle, racine, 0, 0.12, 0);

  // Globe blanc cerclé de méridiens dorés.
  const globe = new Group();
  globe.position.y = 0.46;
  racine.add(globe);
  maillage(new SphereGeometry(0.3, tour, Math.round(tour / 2)), clair, globe);
  for (let k = 0; k < 3; k++) maillage(new TorusGeometry(0.305, 0.008, 3, tour), or, globe).rotation.y = (k * Math.PI) / 3;
  maillage(new TorusGeometry(0.305, 0.008, 3, tour), or, globe).rotation.x = Math.PI / 2;
  tige(new Vector3(0, 0.76, 0), new Vector3(0, VOL - 0.04, 0), 0.008, cellule, racine, 4);

  // L'avion, nez vers le visiteur.
  const avion = new Group();
  racine.add(avion);
  maillage(new BoxGeometry(1.12, 0.024, 0.2), or, avion);
  const nbCellules = c.leger ? 4 : 8;
  for (let i = 0; i < nbCellules; i++) {
    const x = -0.5 + ((i + 0.5) * 1.0) / nbCellules;
    maillage(new BoxGeometry(1.0 / nbCellules - 0.015, 0.006, 0.16), cellule, avion, x, 0.013, 0);
  }
  maillage(new CylinderGeometry(0.03, 0.015, 0.6, 6), clair, avion, 0, -0.02, -0.08).rotation.x = Math.PI / 2;
  maillage(new IcosahedronGeometry(0.04, 0), clair, avion, 0, -0.02, 0.2);
  maillage(new BoxGeometry(0.012, 0.12, 0.08), or, avion, 0, 0.04, -0.36);
  maillage(new BoxGeometry(0.32, 0.01, 0.06), or, avion, 0, -0.01, -0.36);

  // Quatre moteurs et leurs hélices.
  const helices = [-0.38, -0.18, 0.18, 0.38].map((x) => {
    maillage(new CylinderGeometry(0.02, 0.02, 0.12, 6), clair, avion, x, -0.035, 0.05).rotation.x = Math.PI / 2;
    const h = new Group();
    h.position.set(x, -0.035, 0.11);
    avion.add(h);
    maillage(new BoxGeometry(0.15, 0.014, 0.004), clair, h);
    return h;
  });
  const phase = c.aleatoire() * 6;

  animer(racine, (s) => {
    globe.rotation.y = s * 0.3;
    avion.position.set(0, VOL + Math.sin(s * 1.1 + phase) * 0.03, 0);
    avion.rotation.set(0.4, 0, Math.sin(s * 0.7 + phase) * 0.05);
    helices.forEach((h, i) => (h.rotation.z = s * 12 + i));
  });
  return racine;
};

export default solarImpulse;
