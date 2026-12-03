/** Le Raspberry Pi : une petite carte verte et ses ports dorés, dressée sous une framboise qui tourne. */
import { BoxGeometry, ConeGeometry, CylinderGeometry, Group, IcosahedronGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, segments, tige } from '../outils';

const VERT = '#9be38f';

const raspberryPi: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  const carte = matiere(VERT, { roughness: 0.45 });
  const or = metal(PALETTE.reussite, { metalness: 0.65, roughness: 0.3 });
  const fruit = lueur(PALETTE.indice, 0.5);

  maillage(new CylinderGeometry(0.46, 0.52, 0.07, segments(c, 16, 6)), socle, racine, 0, 0.035, 0);
  for (const x of [-0.3, 0.3]) tige(new Vector3(x, 0.07, -0.12), new Vector3(x, 0.42, -0.06), 0.02, socle, racine, 6);

  // La carte, inclinée vers le visiteur (y local : face des composants).
  const pi = new Group();
  pi.position.set(0, 0.5, 0);
  pi.rotation.x = 1.15;
  racine.add(pi);
  maillage(new BoxGeometry(0.9, 0.03, 0.58), carte, pi);
  maillage(new BoxGeometry(0.17, 0.03, 0.17), socle, pi, -0.06, 0.03, 0.02);
  maillage(new BoxGeometry(0.09, 0.02, 0.09), socle, pi, 0.16, 0.025, 0.06);
  for (const z of [-0.17, 0, 0.17]) maillage(new BoxGeometry(0.17, 0.13, 0.13), or, pi, 0.36, 0.08, z);
  for (const x of [-0.28, -0.1, 0.06]) maillage(new BoxGeometry(0.09, 0.05, 0.06), or, pi, x, 0.04, 0.26);

  // Connecteur GPIO : deux rangées de broches dorées.
  const broches = c.leger ? 10 : 20;
  maillage(new BoxGeometry(0.58, 0.02, 0.05), socle, pi, -0.06, 0.025, -0.24);
  for (let i = 0; i < broches; i++) {
    for (const z of [-0.255, -0.225]) maillage(new BoxGeometry(0.012, 0.07, 0.012), or, pi, -0.33 + (i * 0.54) / (broches - 1), 0.05, z);
  }
  const led = maillage(new BoxGeometry(0.03, 0.02, 0.02), fruit, pi, -0.4, 0.025, 0.22);

  // Framboise : des grains roses en ellipsoïde et une couronne de feuilles.
  const framboise = new Group();
  racine.add(framboise);
  const grain = new IcosahedronGeometry(0.05, 0);
  const anneaux = c.leger ? 4 : 5;
  for (let j = 0; j < anneaux; j++) {
    const phi = 0.35 + (j / (anneaux - 1)) * 2.5;
    const n = Math.max(3, Math.round(Math.sin(phi) * (c.leger ? 6 : 8)));
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + j * 0.4;
      maillage(grain, fruit, framboise, Math.sin(phi) * Math.cos(a) * 0.14, Math.cos(phi) * 0.16, Math.sin(phi) * Math.sin(a) * 0.14);
    }
  }
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    const feuille = maillage(new ConeGeometry(0.035, 0.14, 4), carte, framboise, Math.cos(a) * 0.07, 0.19, Math.sin(a) * 0.07);
    feuille.rotation.set(Math.sin(a) * 1.1, 0, -Math.cos(a) * 1.1);
  }
  const phase = c.aleatoire() * 6;

  animer(racine, (s) => {
    framboise.position.set(0, 1.25 + Math.sin(s * 1.2 + phase) * 0.04, 0);
    framboise.rotation.y = s * 0.6;
    led.visible = Math.floor(s * 2) % 2 === 0;
  });
  return racine;
};

export default raspberryPi;
