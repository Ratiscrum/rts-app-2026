/** L'IA générative grand public : un réseau de neurones parcouru d'influx, qui répond dans une bulle de dialogue en train d'écrire. */
import { ConeGeometry, CylinderGeometry, ExtrudeGeometry, Group, IcosahedronGeometry, OctahedronGeometry, Vector3, type Mesh } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, metal, rectangleArrondi, segments, tige } from '../outils';

const COUCHES = [3, 5, 5, 3];

const iaGenerative: FabriqueSculpture = (c) => {
  const racine = new Group();
  const or = metal(PALETTE.reussite, { metalness: 0.5 });
  const clair = metal(PALETTE.texte, { metalness: 0.3, roughness: 0.4 });
  const influx = lueur('#c9b3ff', 1);
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });

  maillage(new CylinderGeometry(0.36, 0.42, 0.07, segments(c, 16, 6)), socle, racine, 0, 0.035, 0);

  // Réseau : des couches en anneau le long de x.
  const noeud = new IcosahedronGeometry(0.055, c.leger ? 0 : 1);
  const couches: Vector3[][] = COUCHES.map((n, i) => {
    const x = -0.42 + i * 0.28;
    const r = n === 3 ? 0.13 : 0.23;
    return Array.from({ length: n }, (_, j) => {
      const a = (j / n) * Math.PI * 2 + i * 0.4;
      return new Vector3(x, 0.56 + Math.cos(a) * r, Math.sin(a) * r);
    });
  });
  couches.flat().forEach((p) => maillage(noeud, or, racine, p.x, p.y, p.z));
  for (let i = 0; i < couches.length - 1; i++) {
    for (const p of couches[i]!) for (const q of couches[i + 1]!) tige(p, q, 0.006, clair, racine, 3);
  }
  // Pied du réseau.
  tige(new Vector3(-0.42, 0.07, 0), new Vector3(-0.42, 0.43, 0), 0.02, socle, racine);
  tige(new Vector3(0.42, 0.07, 0), new Vector3(0.42, 0.43, 0), 0.02, socle, racine);

  // Influx : chacun suit un chemin d'une entrée vers une sortie.
  const goutte = new OctahedronGeometry(0.03, 0);
  const influxs = Array.from({ length: c.leger ? 4 : 7 }, (_, k) => ({
    chemin: couches.map((couche) => couche[Math.floor(c.aleatoire() * couche.length)]!),
    phase: k / 7 + c.aleatoire() * 0.1,
    maillage: maillage(goutte, influx, racine),
  }));

  // Bulle de dialogue au-dessus de la sortie.
  const bulle = new Group();
  bulle.position.set(0.1, 1.25, 0);
  racine.add(bulle);
  const courbes = segments(c, 6, 2);
  const forme = new ExtrudeGeometry(rectangleArrondi(0.6, 0.3, 0.12), {
    depth: 0.05,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 1,
    curveSegments: courbes,
  });
  maillage(forme, clair, bulle, 0, 0, -0.025);
  const queue = maillage(new ConeGeometry(0.06, 0.16, 4), clair, bulle, 0.2, -0.19, 0);
  queue.rotation.z = Math.PI - 0.5;
  const points: Mesh[] = [-1, 0, 1].map((i) => maillage(new IcosahedronGeometry(0.04, 0), influx, bulle, i * 0.13, 0, 0.05));

  animer(racine, (s) => {
    for (const f of influxs) {
      const t = ((s * 0.35 + f.phase) % 1) * (f.chemin.length - 1);
      const i = Math.min(Math.floor(t), f.chemin.length - 2);
      f.maillage.position.lerpVectors(f.chemin[i]!, f.chemin[i + 1]!, t - i);
    }
    points.forEach((p, i) => (p.position.y = Math.max(0, Math.sin(s * 5 - i * 0.9)) * 0.05));
    bulle.position.y = 1.25 + Math.sin(s * 1.2) * 0.02;
  });
  return racine;
};

export default iaGenerative;
