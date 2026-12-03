/** Le premier vaccin contre le paludisme : un flacon protégé par un dôme de lumière, qu'un moustique survole sans pouvoir l'atteindre. */
import { ConeGeometry, CylinderGeometry, Group, IcosahedronGeometry, TorusGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, segments, tige } from '../outils';

const DOME = 0.5;

const vaccinPaludisme: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  const or = metal(PALETTE.reussite, { metalness: 0.5 });
  const verre = matiere(PALETTE.texte, { transparent: true, opacity: 0.45, roughness: 0.1 });
  const bouclier = lueur(PALETTE.souvenir, 0.9);
  const tour = segments(c, 14, 8);

  maillage(new CylinderGeometry(0.52, 0.56, 0.07, segments(c, 24, 8)), socle, racine, 0, 0.035, 0);

  // Le flacon de vaccin, son liquide et sa capsule dorée.
  maillage(new CylinderGeometry(0.16, 0.16, 0.36, tour, 1, true), verre, racine, 0, 0.25, 0);
  maillage(new CylinderGeometry(0.14, 0.14, 0.22, tour), bouclier, racine, 0, 0.19, 0);
  maillage(new CylinderGeometry(0.09, 0.16, 0.06, tour, 1, true), verre, racine, 0, 0.46, 0);
  maillage(new CylinderGeometry(0.1, 0.1, 0.07, tour), or, racine, 0, 0.52, 0);

  // Le dôme protecteur : méridiens et parallèles de lumière.
  const dome = new Group();
  dome.position.y = 0.07;
  racine.add(dome);
  const meridiens = segments(c, 4, 3);
  for (let i = 0; i < meridiens; i++) {
    const m = maillage(new TorusGeometry(DOME, 0.008, 3, segments(c, 24, 12), Math.PI), bouclier, dome);
    m.rotation.y = (i / meridiens) * Math.PI;
  }
  for (const h of [0.25, 0.42]) {
    const p = maillage(new TorusGeometry(Math.sqrt(DOME * DOME - h * h), 0.008, 3, segments(c, 32, 12)), bouclier, dome, 0, h, 0);
    p.rotation.x = Math.PI / 2;
  }

  // Le moustique : corps doré, ailes de verre, longues pattes et trompe.
  const vol = new Group();
  racine.add(vol);
  const moustique = new Group();
  moustique.position.set(0.17, 0, 0);
  moustique.scale.setScalar(1.6);
  vol.add(moustique);
  maillage(new IcosahedronGeometry(0.04, 0), or, moustique, 0, 0, 0);
  maillage(new IcosahedronGeometry(0.025, 0), or, moustique, 0, 0.01, 0.05);
  const abdomen = maillage(new ConeGeometry(0.03, 0.18, 5), or, moustique, 0, 0.02, -0.12);
  abdomen.rotation.x = -Math.PI / 2 - 0.25;
  tige(new Vector3(0, 0.0, 0.07), new Vector3(0, -0.06, 0.16), 0.004, or, moustique, 3);
  for (let i = 0; i < 3; i++) {
    for (const cote of [-1, 1]) {
      const z = 0.03 - i * 0.03;
      const genou = new Vector3(cote * 0.1, 0.03, z + (i - 1) * 0.04);
      tige(new Vector3(0, -0.01, z), genou, 0.003, or, moustique, 3);
      tige(genou, new Vector3(cote * 0.13, -0.12, z + (i - 1) * 0.07), 0.003, or, moustique, 3);
    }
  }
  const ailes = [-1, 1].map((cote) => {
    const pivot = new Group();
    pivot.position.set(0, 0.035, 0);
    moustique.add(pivot);
    const aile = maillage(new IcosahedronGeometry(0.1, 1), verre, pivot, cote * 0.1, 0, -0.02);
    aile.scale.set(1, 0.05, 0.35);
    return { pivot, cote };
  });

  const phase = c.aleatoire() * Math.PI * 2;
  animer(racine, (s) => {
    vol.rotation.y = phase - s * 0.7;
    vol.position.y = 1.0 + Math.sin(s * 1.6) * 0.1;
    ailes.forEach(({ pivot, cote }) => (pivot.rotation.z = cote * Math.sin(s * 30) * 0.45));
  });
  return racine;
};

export default vaccinPaludisme;
