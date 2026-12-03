/** Les droits des personnes handicapées : une personne en fauteuil roulant doré, bras levés, parmi deux amis, sous une étoile. */
import { BoxGeometry, ConeGeometry, CylinderGeometry, Group, IcosahedronGeometry, OctahedronGeometry, TorusGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, segments, tige } from '../outils';

const RAYON_ROUE = 0.25;

const conventionHandicap: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  const or = metal(PALETTE.reussite, { metalness: 0.6, roughness: 0.3 });
  const clair = matiere(PALETTE.texte);
  const etoile = lueur(PALETTE.indice, 0.9);
  const tour = segments(c, 18, 8);

  maillage(new CylinderGeometry(0.46, 0.52, 0.07, segments(c, 16, 6)), socle, racine, 0, 0.035, 0);

  // Fauteuil : deux grandes roues, siège, dossier, poignées, roulettes et repose-pieds.
  const fauteuil = new Group();
  fauteuil.position.set(0, 0.07, 0.06);
  racine.add(fauteuil);
  const roues = [-0.2, 0.2].map((z) => {
    const roue = new Group();
    roue.position.set(-0.03, RAYON_ROUE + 0.01, z);
    fauteuil.add(roue);
    maillage(new TorusGeometry(RAYON_ROUE, 0.022, 4, tour), or, roue);
    maillage(new TorusGeometry(RAYON_ROUE - 0.05, 0.008, 3, tour), clair, roue, 0, 0, z > 0 ? 0.03 : -0.03);
    maillage(new CylinderGeometry(0.03, 0.03, 0.05, 6), clair, roue).rotation.x = Math.PI / 2;
    for (let k = 0; k < 3; k++) maillage(new BoxGeometry(RAYON_ROUE * 2, 0.012, 0.012), clair, roue).rotation.z = (k * Math.PI) / 3;
    return roue;
  });
  maillage(new BoxGeometry(0.36, 0.035, 0.38), or, fauteuil, 0.05, 0.3, 0);
  const dossier = maillage(new BoxGeometry(0.035, 0.34, 0.38), or, fauteuil, -0.15, 0.48, 0);
  dossier.rotation.z = 0.12;
  for (const z of [-0.17, 0.17]) {
    tige(new Vector3(-0.18, 0.63, z), new Vector3(-0.27, 0.66, z), 0.014, clair, fauteuil, 5);
    tige(new Vector3(0.2, 0.3, z), new Vector3(0.24, 0.07, z), 0.014, or, fauteuil, 5);
    tige(new Vector3(0.2, 0.3, z * 0.8), new Vector3(0.27, 0.11, z * 0.8), 0.012, or, fauteuil, 5);
    maillage(new TorusGeometry(0.045, 0.014, 3, 8), clair, fauteuil, 0.24, 0.045, z);
  }
  maillage(new BoxGeometry(0.1, 0.018, 0.3), or, fauteuil, 0.28, 0.11, 0);

  // La personne assise, bras levés.
  tige(new Vector3(-0.06, 0.33, 0), new Vector3(-0.08, 0.66, 0), 0.075, clair, fauteuil, 7);
  maillage(new IcosahedronGeometry(0.08, 1), clair, fauteuil, -0.06, 0.8, 0);
  for (const z of [-0.07, 0.07]) {
    tige(new Vector3(-0.05, 0.37, z), new Vector3(0.18, 0.39, z), 0.045, clair, fauteuil, 6);
    tige(new Vector3(0.18, 0.39, z), new Vector3(0.25, 0.15, z), 0.04, clair, fauteuil, 6);
    tige(new Vector3(-0.07, 0.62, z * 1.4), new Vector3(0.04, 0.95, z * 2.4), 0.03, clair, fauteuil, 6);
  }

  // Deux amis debout derrière, qui font signe.
  for (const x of [-0.36, 0.36]) {
    maillage(new ConeGeometry(0.1, 0.5, 7), clair, racine, x, 0.32, -0.36);
    maillage(new IcosahedronGeometry(0.07, 1), clair, racine, x, 0.65, -0.36);
    tige(new Vector3(x * 0.85, 0.48, -0.36), new Vector3(x * 0.55, 0.62, -0.26), 0.022, clair, racine, 5);
  }

  // Étoile de la convention.
  const astre = maillage(new OctahedronGeometry(0.1, 0), etoile, racine, 0, 1.32, 0);

  animer(racine, (s) => {
    fauteuil.position.x = Math.sin(s * 0.8) * 0.04;
    roues.forEach((r) => (r.rotation.z = -fauteuil.position.x / RAYON_ROUE));
    astre.rotation.y = s;
    astre.scale.setScalar(1 + Math.sin(s * 2) * 0.12);
  });
  return racine;
};

export default conventionHandicap;
