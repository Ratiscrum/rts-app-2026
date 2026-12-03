/** Les enzymes mangeuses de plastique : une enzyme verte croque une vieille bouteille, et les miettes ressortent en billes neuves qui s'empilent. */
import { CylinderGeometry, Group, IcosahedronGeometry, LatheGeometry, OctahedronGeometry, SphereGeometry, Vector2, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, segments, tige } from '../outils';

const enzymesPlastique: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle);
  const plastique = matiere(PALETTE.souvenir, { transparent: true, opacity: 0.7, emissive: PALETTE.souvenir, emissiveIntensity: 0.25, roughness: 0.1 });
  const enzyme = matiere('#9be38f', { emissive: '#9be38f', emissiveIntensity: 0.2 });
  const neuf = lueur('#ff9de2', 0.8);

  maillage(new CylinderGeometry(0.46, 0.52, 0.07, segments(c, 16, 6)), socle, racine, 0, 0.035, 0);

  // La bouteille, presque couchée, le fond dans la bouche de l'enzyme.
  const profil = [
    [0.0, 0.0],
    [0.13, 0.0],
    [0.14, 0.04],
    [0.14, 0.42],
    [0.11, 0.5],
    [0.05, 0.58],
    [0.045, 0.66],
    [0.055, 0.67],
    [0.055, 0.71],
    [0.0, 0.71],
  ].map(([x, y]) => new Vector2(x, y));
  const bouteille = new Group();
  bouteille.position.set(-0.2, 0.4, 0);
  bouteille.rotation.z = -1.37;
  bouteille.scale.setScalar(0.75);
  racine.add(bouteille);
  maillage(new LatheGeometry(profil, segments(c, 12, 6)), plastique, bouteille, 0, 0.1, 0);
  maillage(new CylinderGeometry(0.06, 0.06, 0.05, segments(c, 8, 5)), socle, bouteille, 0, 0.83, 0);
  tige(new Vector3(0.22, 0.07, 0), new Vector3(0.22, 0.42, 0), 0.02, socle, racine);
  tige(new Vector3(-0.25, 0.07, 0), new Vector3(-0.25, 0.26, 0), 0.03, socle, racine);

  // L'enzyme : une boule à grande bouche qui s'ouvre et se ferme sur le fond de la bouteille.
  const bete = new Group();
  bete.position.set(-0.25, 0.42, 0);
  racine.add(bete);
  const tour = segments(c, 14, 7);
  const haut = maillage(new SphereGeometry(0.2, tour, segments(c, 6, 3), 0, Math.PI * 2, 0, Math.PI / 2), enzyme, bete);
  const bas = maillage(new SphereGeometry(0.2, tour, segments(c, 6, 3), 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), enzyme, bete);
  for (const s of [-1, 1]) maillage(new IcosahedronGeometry(0.03, 0), neuf, haut, s * 0.06, 0.1, 0.16);
  // Petites pattes de protéine.
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * 0.6 + (i / 4) * Math.PI * 0.8;
    const p = maillage(new OctahedronGeometry(0.04, 0), enzyme, bete, Math.cos(a) * 0.21, 0.02 + (c.aleatoire() - 0.5) * 0.15, Math.sin(a) * 0.21);
    p.scale.set(1, 1, 0.6);
  }

  // Les billes neuves, rangées en pile, et les miettes de plastique avalées.
  const bille = new IcosahedronGeometry(0.04, 0);
  for (let r = 0; r < 3; r++) {
    for (let k = 0; k < 3 - r; k++) {
      maillage(bille, neuf, racine, -0.38 + k * 0.085 + r * 0.0425, 0.11 + r * 0.07, 0.25);
    }
  }
  const miettes = [0, 1, 2, 3].map((i) => ({ m: maillage(new OctahedronGeometry(0.025, 0), plastique, racine), phase: i / 4 }));

  animer(racine, (s) => {
    const bouche = (Math.sin(s * 3) * 0.5 + 0.5) * 0.45;
    haut.rotation.z = bouche;
    bas.rotation.z = -bouche * 0.4;
    bete.position.y = 0.42 + Math.sin(s * 1.5) * 0.02;
    for (const m of miettes) {
      const k = (s * 0.5 + m.phase) % 1;
      m.m.position.set(0.12 - k * 0.24, 0.47 + Math.sin(k * Math.PI) * 0.05, (m.phase - 0.4) * 0.12);
      m.m.rotation.set(s * 2, s * 3, 0);
      m.m.scale.setScalar(1 - k * 0.5);
    }
  });
  return racine;
};

export default enzymesPlastique;
