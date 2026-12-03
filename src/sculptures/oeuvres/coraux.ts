/** Les coraux refleurissent : un récif de coraux branchus et colorés sur un rocher, des poissons qui tournent autour. */
import { ConeGeometry, CylinderGeometry, DodecahedronGeometry, Group, IcosahedronGeometry, OctahedronGeometry, Vector3, type Material } from 'three';
import type { ContexteSculpture, FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, peindre, segments, tige } from '../outils';

const TEINTES = [PALETTE.indice, '#ff8a5c', '#c9b3ff', PALETTE.reussite];

/** Branche récursive : un segment, puis deux ou trois rameaux plus fins. */
function branche(c: ContexteSculpture, parent: Group, mat: Material, debut: Vector3, dir: Vector3, long: number, rayon: number, niveau: number, teinte: string): void {
  const fin = debut.clone().addScaledVector(dir, long);
  peindre(tige(debut, fin, rayon, mat, parent, 5).geometry, teinte);
  if (niveau === 0) {
    maillage(peindre(new IcosahedronGeometry(rayon * 1.8, 0), teinte), mat, parent, fin.x, fin.y, fin.z);
    return;
  }
  const n = c.aleatoire() < 0.5 ? 2 : 3;
  for (let i = 0; i < n; i++) {
    const a = c.aleatoire() * Math.PI * 2;
    const d = dir.clone().add(new Vector3(Math.cos(a) * 0.55, 0.15, Math.sin(a) * 0.55)).normalize();
    branche(c, parent, mat, fin, d, long * 0.72, rayon * 0.72, niveau - 1, teinte);
  }
}

const coraux: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  const corail = matiere(PALETTE.texte, { vertexColors: true, roughness: 0.5 });
  const poisson = lueur(PALETTE.souvenir, 0.8);
  const bulle = lueur(PALETTE.texte, 0.6, { transparent: true, opacity: 0.6 });

  maillage(new CylinderGeometry(0.44, 0.5, 0.07, segments(c, 18, 8)), socle, racine, 0, 0.035, 0);
  const rocher = maillage(new DodecahedronGeometry(0.34, 0), socle, racine, 0, 0.12, 0);
  rocher.scale.set(1, 0.35, 0.9);

  // Les coraux branchus, chacun sa couleur, qui ondulent doucement.
  const recif = new Group();
  racine.add(recif);
  const niveaux = c.leger ? 2 : 3;
  const pieds: [number, number, number][] = [
    [-0.12, 0.17, -0.05],
    [0.14, 0.15, -0.08],
    [0.02, 0.17, 0.12],
    [-0.15, 0.12, 0.17],
  ];
  const touffes = pieds.map(([x, y, z], i) => {
    const g = new Group();
    g.position.set(x, y, z);
    recif.add(g);
    const long = i === 2 ? 0.2 : 0.26;
    branche(c, g, corail, new Vector3(0, 0, 0), new Vector3(0, 1, 0), long, 0.028, niveaux, TEINTES[i]!);
    return g;
  });

  // Un corail cerveau, vert, au pied du récif.
  const cerveau = maillage(peindre(new IcosahedronGeometry(0.1, 1), '#9be38f'), corail, racine, 0.22, 0.16, 0.14);
  cerveau.scale.set(1, 0.7, 1);

  // Poissons en orbite et bulles qui montent.
  const banc = [0, 1, 2].map((i) => {
    const f = new Group();
    racine.add(f);
    const corps = maillage(new OctahedronGeometry(0.05, 0), poisson, f);
    corps.scale.set(1.6, 0.9, 0.5);
    const queue = maillage(new ConeGeometry(0.035, 0.05, 3), poisson, f, -0.085, 0, 0);
    queue.rotation.z = -Math.PI / 2;
    return { f, rayon: 0.42 - i * 0.04, hauteur: 0.55 + i * 0.22, vitesse: 0.5 + i * 0.15 };
  });
  const bulles = [0, 1, 2, 3].map(() => maillage(new IcosahedronGeometry(0.02, 0), bulle, racine));
  const departs = bulles.map(() => [(c.aleatoire() - 0.5) * 0.5, (c.aleatoire() - 0.5) * 0.5] as const);

  animer(racine, (s) => {
    touffes.forEach((t, i) => {
      t.rotation.z = Math.sin(s * 0.9 + i) * 0.06;
      t.rotation.x = Math.cos(s * 0.7 + i) * 0.05;
    });
    banc.forEach((b, i) => {
      const a = s * b.vitesse * (i % 2 ? -1 : 1) + i * 2;
      b.f.position.set(Math.cos(a) * b.rayon, b.hauteur + Math.sin(s * 1.5 + i) * 0.04, Math.sin(a) * b.rayon);
      b.f.rotation.y = i % 2 ? -a + Math.PI / 2 : -a - Math.PI / 2;
    });
    bulles.forEach((m, i) => {
      const k = (s * 0.3 + i / 4) % 1;
      const [x, z] = departs[i]!;
      m.position.set(x + Math.sin(k * 8) * 0.02, 0.3 + k * 1.2, z);
      m.scale.setScalar(0.6 + k);
    });
  });
  return racine;
};

export default coraux;
