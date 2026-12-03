/** Les greniers partagés : un grand silo de grain qui remplit les paniers de trois continents, au milieu des épis. */
import { ConeGeometry, CylinderGeometry, Group, OctahedronGeometry, TorusGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { NUANCIER_SCULPTURES, PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, peindre, segments, tige } from '../outils';

const greniersPartages: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle);
  const peint = matiere('#ffffff', { vertexColors: true });
  const grain = lueur(PALETTE.reussite, 0.9);
  const cercle = lueur(PALETTE.souvenir, 1.1);

  maillage(new CylinderGeometry(0.52, 0.56, 0.07, segments(c, 20, 8)), socle, racine, 0, 0.035, 0);

  // Le silo : corps clair cerclé de lumière, toit orangé.
  const n = segments(c, 14, 7);
  maillage(peindre(new CylinderGeometry(0.2, 0.2, 0.8, n), PALETTE.texte), peint, racine, 0, 0.47, -0.12);
  maillage(peindre(new ConeGeometry(0.25, 0.28, n), NUANCIER_SCULPTURES[5]), peint, racine, 0, 1.01, -0.12);
  for (const y of [0.3, 0.55, 0.8]) maillage(new TorusGeometry(0.205, 0.012, 3, n), cercle, racine, 0, y, -0.12).rotation.x = Math.PI / 2;
  maillage(peindre(new CylinderGeometry(0.05, 0.05, 0.06, 6), PALETTE.socle), peint, racine, 0, 1.17, -0.12);

  // Trois paniers, un par continent, reliés au silo par des goulottes.
  const panier = peindre(new CylinderGeometry(0.11, 0.08, 0.12, segments(c, 10, 6), 1, true), PALETTE.reussite);
  const tas = peindre(new ConeGeometry(0.1, 0.07, segments(c, 10, 6)), PALETTE.reussite);
  const sortie = new Vector3(0, 0.3, -0.12);
  const paniers = [-1.9, 0, 1.9].map((a) => {
    const p = new Vector3(Math.sin(a) * 0.4, 0.13, Math.cos(a) * 0.32 + 0.08);
    maillage(panier, peint, racine, p.x, p.y, p.z);
    maillage(tas, peint, racine, p.x, p.y + 0.08, p.z);
    tige(sortie, new Vector3(p.x, 0.22, p.z), 0.012, cercle, racine, 4);
    return p;
  });

  // Des épis de blé autour.
  const epi = peindre(new OctahedronGeometry(0.03, 0), PALETTE.reussite);
  for (let i = 0; i < segments(c, 7, 4); i++) {
    const a = 1 + i * 0.6 + c.aleatoire() * 0.2;
    const r = 0.42 + c.aleatoire() * 0.06;
    const b = new Vector3(Math.cos(a) * r, 0.07, -Math.abs(Math.sin(a)) * r * 0.7 - 0.1);
    const h = new Vector3(b.x * 1.05, 0.38 + c.aleatoire() * 0.15, b.z);
    tige(b, h, 0.006, peint, racine, 3).geometry = peindre(new CylinderGeometry(0.006, 0.006, b.distanceTo(h), 3), NUANCIER_SCULPTURES[3]);
    maillage(epi, peint, racine, h.x, h.y + 0.04, h.z).scale.set(1, 2.4, 1);
  }

  // Le grain qui coule du silo vers chaque panier.
  const goutte = new OctahedronGeometry(0.025, 0);
  const flux = paniers.flatMap((p) => [0, 1].map((k) => ({ p, k, m: maillage(goutte, grain, racine) })));

  animer(racine, (s) => {
    for (const f of flux) {
      const t = (s * 0.5 + f.k / 2) % 1;
      f.m.position.set(sortie.x + (f.p.x - sortie.x) * t, 0.3 - t * 0.06 + 0.03, sortie.z + (f.p.z - sortie.z) * t);
    }
  });
  return racine;
};

export default greniersPartages;
