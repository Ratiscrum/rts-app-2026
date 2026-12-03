/** La batterie au sel : une grosse batterie coiffée de cristaux de sel, dont la jauge suit le soleil et la lune qui tournent derrière elle. */
import { BoxGeometry, CylinderGeometry, Group, IcosahedronGeometry, ConeGeometry } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, segments } from '../outils';

const batterieSel: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle);
  const coque = matiere(PALETTE.souvenir, { metalness: 0.3, roughness: 0.4 });
  const sel = matiere(PALETTE.texte, { roughness: 0.3, metalness: 0.05 });
  const lumiere = lueur(PALETTE.reussite, 1);

  maillage(new CylinderGeometry(0.46, 0.5, 0.07, segments(c, 18, 8)), socle, racine, 0, 0.035, 0);

  // La batterie et sa jauge.
  maillage(new BoxGeometry(0.5, 0.66, 0.32), coque, racine, 0, 0.4, 0.06);
  maillage(new BoxGeometry(0.34, 0.54, 0.02), sel, racine, 0, 0.4, 0.225);
  const barres = [0, 1, 2, 3].map((i) => maillage(new BoxGeometry(0.26, 0.09, 0.02), lumiere, racine, 0, 0.2 + i * 0.13, 0.24));
  for (const x of [-0.13, 0.13]) maillage(new CylinderGeometry(0.035, 0.035, 0.05, segments(c, 8, 5)), sel, racine, x, 0.755, 0.06);

  // Les cristaux de sel empilés sur le dessus.
  for (let i = 0; i < 5; i++) {
    const t = 0.045 + c.aleatoire() * 0.03;
    const cube = maillage(new BoxGeometry(t, t, t), sel, racine, (c.aleatoire() - 0.5) * 0.12, 0.73 + t / 2 + (i > 2 ? t * 0.8 : 0), 0.04 + (c.aleatoire() - 0.5) * 0.14);
    cube.rotation.set(c.aleatoire(), c.aleatoire() * 2, 0);
  }

  // Le soleil et la lune qui tournent derrière : le jour charge, la nuit décharge.
  const cycle = new Group();
  cycle.position.set(0, 1.12, -0.28);
  racine.add(cycle);
  const soleil = new Group();
  soleil.position.set(0, 0.3, 0);
  cycle.add(soleil);
  maillage(new IcosahedronGeometry(0.085, c.leger ? 0 : 1), lumiere, soleil);
  const r = segments(c, 8, 5);
  for (let i = 0; i < r; i++) {
    const a = (i / r) * Math.PI * 2;
    maillage(new ConeGeometry(0.02, 0.06, 4), lumiere, soleil, Math.cos(a) * 0.12, Math.sin(a) * 0.12, 0).rotation.z = a - Math.PI / 2;
  }
  const lune = new Group();
  lune.position.set(0, -0.3, 0);
  cycle.add(lune);
  maillage(new IcosahedronGeometry(0.075, c.leger ? 0 : 1), sel, lune);
  maillage(new IcosahedronGeometry(0.07, c.leger ? 0 : 1), coque, lune, 0.045, 0.025, 0.02);

  animer(racine, (s) => {
    const a = s * 0.5;
    cycle.rotation.z = a;
    soleil.rotation.z = -a;
    lune.rotation.z = -a;
    const charge = 0.5 + 0.5 * Math.cos(a);
    barres.forEach((b, i) => (b.scale.x = Math.min(1, Math.max(0.08, charge * 4 - i))));
  });
  return racine;
};

export default batterieSel;
