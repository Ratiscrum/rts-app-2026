/** Les forêts d'algues : de grandes laminaires vertes qui ondulent sous une surface cyan, et des poissons qui tournent entre elles. */
import { ConeGeometry, CylinderGeometry, DoubleSide, Group, IcosahedronGeometry, OctahedronGeometry, RingGeometry } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, maillage, matiere, metal, segments } from '../outils';

const foretsAlgues: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle);
  const algue = matiere('#9be38f', { emissive: '#9be38f', emissiveIntensity: 0.15, side: DoubleSide });
  const eau = matiere(PALETTE.souvenir, {
    transparent: true,
    opacity: 0.75,
    emissive: PALETTE.souvenir,
    emissiveIntensity: 0.9,
    side: DoubleSide,
    depthWrite: false,
  });
  const poisson = matiere('#ff8a5c', { emissive: '#ff8a5c', emissiveIntensity: 0.3 });

  maillage(new CylinderGeometry(0.44, 0.5, 0.07, segments(c, 16, 6)), socle, racine, 0, 0.035, 0);
  // Rochers du fond.
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + c.aleatoire();
    const r = maillage(new IcosahedronGeometry(0.06 + c.aleatoire() * 0.04, 0), socle, racine, Math.cos(a) * 0.3, 0.08, Math.sin(a) * 0.3);
    r.scale.y = 0.6;
  }

  // Les laminaires : une chaîne de lames qui ondulent, chaque lame accrochée à la précédente.
  const lame = new OctahedronGeometry(1, 0);
  const tiges = segments(c, 7, 4);
  const maillons = segments(c, 9, 6);
  const pas = 1.25 / maillons;
  const chaines: { segments: Group[]; phase: number }[] = [];
  for (let i = 0; i < tiges; i++) {
    const a = (i / tiges) * Math.PI * 2 + c.aleatoire() * 0.5;
    const r = 0.06 + c.aleatoire() * 0.16;
    let parent: Group = new Group();
    parent.position.set(Math.cos(a) * r, 0.07, Math.sin(a) * r);
    racine.add(parent);
    const liste: Group[] = [];
    const hauteur = 0.75 + c.aleatoire() * 0.25;
    for (let k = 0; k < maillons; k++) {
      const g = new Group();
      g.position.y = k === 0 ? 0 : pas * hauteur;
      parent.add(g);
      const f = maillage(lame, algue, g, 0, (pas * hauteur) / 2, 0);
      f.scale.set(0.035 + Math.sin((k / maillons) * Math.PI) * 0.03, (pas * hauteur) / 2 + 0.01, 0.008);
      f.rotation.y = c.aleatoire() * Math.PI;
      liste.push(g);
      parent = g;
    }
    chaines.push({ segments: liste, phase: c.aleatoire() * Math.PI * 2 });
  }

  // La surface de l'eau, en haut.
  const surface = maillage(new RingGeometry(0.12, 0.5, segments(c, 24, 10), 1), eau, racine, 0, 1.38, 0);
  surface.rotation.x = -Math.PI / 2;

  // Trois poissons qui tournent.
  const banc = [0, 1, 2].map((i) => {
    const g = new Group();
    racine.add(g);
    const corps = maillage(new OctahedronGeometry(0.06, 0), poisson, g);
    corps.scale.set(1.6, 0.8, 0.5);
    const queue = maillage(new ConeGeometry(0.04, 0.06, 4), poisson, g, -0.11, 0, 0);
    queue.rotation.z = -Math.PI / 2;
    return { g, hauteur: 0.45 + i * 0.3, phase: (i / 3) * Math.PI * 2, rayon: 0.36 - i * 0.03 };
  });

  animer(racine, (s) => {
    for (const ch of chaines) {
      ch.segments.forEach((g, k) => {
        g.rotation.z = Math.sin(s * 0.9 + ch.phase + k * 0.5) * 0.06;
        g.rotation.x = Math.cos(s * 0.7 + ch.phase + k * 0.4) * 0.04;
      });
    }
    for (const p of banc) {
      const a = p.phase + s * 0.5;
      p.g.position.set(Math.cos(a) * p.rayon, p.hauteur + Math.sin(s * 1.3 + p.phase) * 0.04, Math.sin(a) * p.rayon);
      p.g.rotation.y = -a - Math.PI / 2;
    }
  });
  return racine;
};

export default foretsAlgues;
