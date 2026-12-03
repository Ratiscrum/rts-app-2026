/** Les fleuves partagés : un fleuve cyan descend d'une montagne et se divise en trois bras égaux vers trois pays aux couleurs différentes. */
import { BoxGeometry, ConeGeometry, CylinderGeometry, Group, IcosahedronGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, peindre, segments } from '../outils';

const PAYS = ['#9be38f', '#c9b3ff', '#ffc861'];

const fleuvesPartages: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle);
  const terres = matiere('#ffffff', { vertexColors: true, roughness: 0.7 });
  const eau = lueur(PALETTE.souvenir, 0.8);
  const neige = metal(PALETTE.texte, { metalness: 0.2, roughness: 0.6 });

  maillage(new CylinderGeometry(0.5, 0.55, 0.07, segments(c, 18, 6)), socle, racine, 0, 0.035, 0);

  // La montagne au fond, d'où naît le fleuve.
  const mont = maillage(new ConeGeometry(0.3, 0.95, segments(c, 7, 5)), neige, racine, 0, 0.07 + 0.475, -0.3);
  mont.rotation.y = c.aleatoire();
  maillage(peindre(new ConeGeometry(0.22, 0.4, segments(c, 7, 5)), PAYS[0]!), terres, racine, -0.3, 0.27, -0.33);
  maillage(peindre(new ConeGeometry(0.18, 0.32, segments(c, 7, 5)), PAYS[1]!), terres, racine, 0.3, 0.23, -0.36);

  // Le tracé du fleuve : un tronc puis trois bras.
  const source = new Vector3(0, 0.5, -0.1);
  const fourche = new Vector3(0, 0.115, 0.05);
  const bouts = [new Vector3(-0.36, 0.115, 0.36), new Vector3(0, 0.115, 0.46), new Vector3(0.36, 0.115, 0.36)];
  const troncons: [Vector3, Vector3][] = [[source, fourche], ...bouts.map((b): [Vector3, Vector3] => [fourche, b])];
  for (const [a, b] of troncons) {
    const d = new Vector3().subVectors(b, a);
    const plat = new Vector3(d.x, 0, d.z);
    const lit = maillage(new BoxGeometry(0.07, 0.02, plat.length() + 0.04), eau, racine);
    lit.position.copy(a).addScaledVector(d, 0.5);
    lit.rotation.order = 'YXZ';
    lit.rotation.y = Math.atan2(d.x, d.z);
    lit.rotation.x = -Math.atan2(d.y, plat.length());
    lit.scale.z = d.length() / plat.length();
  }

  // Trois pays, chacun avec sa maison, servis à parts égales.
  bouts.forEach((b, i) => {
    const pays = new Group();
    pays.position.set(b.x * 0.82, 0.07, b.z * 0.82 - 0.12);
    racine.add(pays);
    maillage(peindre(new CylinderGeometry(0.14, 0.15, 0.03, 6), PAYS[i]!), terres, pays, 0, 0.015, 0);
    const maison = new Group();
    maison.position.set(i === 1 ? 0.1 : -Math.sign(b.x) * 0.06, 0.03, 0);
    pays.add(maison);
    maillage(new BoxGeometry(0.1, 0.08, 0.08), neige, maison, 0, 0.04, 0);
    const toit = maillage(peindre(new ConeGeometry(0.085, 0.07, 4), PAYS[i]!), terres, maison, 0, 0.115, 0);
    toit.rotation.y = Math.PI / 4;
  });

  // Gouttes qui coulent du haut vers chaque pays, au même rythme.
  const goutte = new IcosahedronGeometry(0.03, 0);
  const gouttes = [0, 1, 2].map((i) => ({ m: maillage(goutte, eau, racine), bout: bouts[i]! }));

  const p = new Vector3();
  animer(racine, (s) => {
    gouttes.forEach((g, i) => {
      const k = (s * 0.35 + i / 3) % 1;
      if (k < 0.5) p.copy(source).lerp(fourche, k * 2);
      else p.copy(fourche).lerp(g.bout, (k - 0.5) * 2);
      g.m.position.set(p.x, p.y + 0.025, p.z);
    });
  });
  return racine;
};

export default fleuvesPartages;
