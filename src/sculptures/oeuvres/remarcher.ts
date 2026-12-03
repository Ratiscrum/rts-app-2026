/** Les fauteuils se lèvent : une silhouette qui marche en quittant son fauteuil roulant, un bracelet lumineux au poignet relié à sa colonne. */
import { BoxGeometry, CylinderGeometry, Group, IcosahedronGeometry, TorusGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, segments, tige } from '../outils';

const remarcher: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle);
  const corps = matiere(PALETTE.souvenir, { emissive: PALETTE.souvenir, emissiveIntensity: 0.15 });
  const fauteuil = metal(PALETTE.texte, { metalness: 0.5 });
  const signal = lueur('#ff9de2', 1.2);

  maillage(new CylinderGeometry(0.46, 0.52, 0.07, segments(c, 16, 6)), socle, racine, 0, 0.035, 0);

  // Le fauteuil roulant laissé derrière, à gauche.
  const chaise = new Group();
  chaise.position.set(-0.28, 0.07, -0.12);
  chaise.rotation.y = 0.35;
  racine.add(chaise);
  const tour = segments(c, 16, 8);
  for (const z of [-0.14, 0.14]) {
    maillage(new TorusGeometry(0.2, 0.018, 4, tour), fauteuil, chaise, 0, 0.2, z);
    maillage(new TorusGeometry(0.05, 0.012, 3, segments(c, 8, 5)), fauteuil, chaise, 0.22, 0.05, z);
    tige(new Vector3(-0.1, 0.5, z), new Vector3(-0.06, 0.26, z), 0.012, fauteuil, chaise, 4);
    tige(new Vector3(-0.06, 0.26, z), new Vector3(0.22, 0.26, z), 0.012, fauteuil, chaise, 4);
    tige(new Vector3(0.22, 0.26, z), new Vector3(0.22, 0.05, z), 0.012, fauteuil, chaise, 4);
  }
  maillage(new BoxGeometry(0.26, 0.03, 0.28), corps, chaise, 0.08, 0.28, 0);
  const dossier = maillage(new BoxGeometry(0.03, 0.22, 0.28), corps, chaise, -0.08, 0.39, 0);
  dossier.rotation.z = -0.15;

  // La silhouette qui s'éloigne à grands pas, vers la droite.
  const marcheur = new Group();
  marcheur.position.set(0.18, 0.07, 0.12);
  marcheur.rotation.y = -0.3;
  racine.add(marcheur);
  const membre = (longueur: number, rayon: number): Group => {
    const g = new Group();
    maillage(new CylinderGeometry(rayon, rayon * 0.85, longueur, 6, 1), corps, g, 0, -longueur / 2, 0);
    return g;
  };
  const bassin = 0.62;
  const jambes = [-1, 1].map((s) => {
    const cuisse = membre(0.3, 0.04);
    cuisse.position.set(0, bassin, s * 0.06);
    marcheur.add(cuisse);
    const tibia = membre(0.3, 0.034);
    tibia.position.y = -0.3;
    cuisse.add(tibia);
    maillage(new BoxGeometry(0.1, 0.03, 0.05), corps, tibia, 0.03, -0.3, 0);
    return { cuisse, tibia, s };
  });
  const torse = maillage(new BoxGeometry(0.14, 0.36, 0.2), corps, marcheur, 0, bassin + 0.2, 0);
  torse.rotation.z = -0.06;
  maillage(new IcosahedronGeometry(0.085, 1), corps, marcheur, 0.02, bassin + 0.5, 0);
  // La colonne lumineuse, dans le dos.
  maillage(new BoxGeometry(0.015, 0.4, 0.015), signal, marcheur, -0.075, bassin + 0.18, 0);
  const bras = [-1, 1].map((s) => {
    const b = membre(0.5, 0.028);
    b.position.set(0, bassin + 0.36, s * 0.13);
    marcheur.add(b);
    return { b, s };
  });
  // Le bracelet au poignet droit (côté visiteur).
  const bracelet = maillage(new TorusGeometry(0.035, 0.012, 3, segments(c, 10, 6)), signal, bras[1]!.b, 0, -0.42, 0);
  bracelet.rotation.x = Math.PI / 2;

  animer(racine, (s) => {
    const p = s * 2.4;
    for (const j of jambes) {
      const phase = Math.sin(p + (j.s > 0 ? 0 : Math.PI));
      j.cuisse.rotation.z = phase * 0.4;
      j.tibia.rotation.z = -Math.max(0, -Math.cos(p + (j.s > 0 ? 0 : Math.PI))) * 0.6;
    }
    for (const a of bras) a.b.rotation.z = -Math.sin(p + (a.s > 0 ? 0 : Math.PI)) * 0.35;
    marcheur.position.y = 0.07 + Math.abs(Math.cos(p)) * 0.015;
    signal.emissiveIntensity = 1 + Math.sin(s * 4) * 0.4;
  });
  return racine;
};

export default remarcher;
