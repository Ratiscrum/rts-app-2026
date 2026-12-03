/** Le traité du plastique : un parchemin scellé au-dessus d'une vitrine de musée où gobelet, paille et sachet sont exposés. */
import { BoxGeometry, CylinderGeometry, DoubleSide, Group, IcosahedronGeometry, PlaneGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { NUANCIER_SCULPTURES, PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, peindre, segments, tige } from '../outils';

const traitePlastique: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle);
  const peint = matiere('#ffffff', { vertexColors: true, side: DoubleSide });
  const vitre = matiere(PALETTE.souvenir, { transparent: true, opacity: 0.25, emissive: PALETTE.souvenir, emissiveIntensity: 0.2, roughness: 0.05 });
  const sceau = lueur(PALETTE.reussite, 0.9);

  maillage(new CylinderGeometry(0.5, 0.54, 0.07, segments(c, 18, 8)), socle, racine, 0, 0.035, 0);

  // Le parchemin déroulé sur deux montants.
  for (const s of [-1, 1]) tige(new Vector3(s * 0.4, 0.07, -0.25), new Vector3(s * 0.4, 1.5, -0.25), 0.018, socle, racine, 5);
  const parchemin = new Group();
  parchemin.position.set(0, 1.12, -0.24);
  racine.add(parchemin);
  maillage(peindre(new PlaneGeometry(0.7, 0.62), PALETTE.texte), peint, parchemin, 0, 0, 0);
  const rouleau = peindre(new CylinderGeometry(0.035, 0.035, 0.8, segments(c, 8, 5)), PALETTE.reussite);
  for (const y of [0.33, -0.33]) maillage(rouleau, peint, parchemin, 0, y, 0.01).rotation.z = Math.PI / 2;
  // Lignes de texte et signatures.
  const ligne = peindre(new BoxGeometry(0.5, 0.018, 0.005), NUANCIER_SCULPTURES[4]);
  for (let i = 0; i < 5; i++) maillage(ligne, peint, parchemin, -0.02 + (c.aleatoire() - 0.5) * 0.04, 0.22 - i * 0.07, 0.006).scale.x = 0.6 + c.aleatoire() * 0.4;
  for (let i = 0; i < 4; i++) {
    const sig = maillage(peindre(new BoxGeometry(0.1, 0.012, 0.005), PALETTE.socle), peint, parchemin, -0.24 + i * 0.12, -0.2, 0.006);
    sig.rotation.z = (c.aleatoire() - 0.5) * 0.5;
  }
  const cachet = maillage(new CylinderGeometry(0.06, 0.06, 0.02, segments(c, 10, 6)), sceau, parchemin, 0.24, -0.2, 0.02);
  cachet.rotation.x = Math.PI / 2;

  // La vitrine du musée et ses trois objets.
  maillage(peindre(new BoxGeometry(0.62, 0.06, 0.42), PALETTE.texte), peint, racine, 0, 0.1, 0.12);
  maillage(new BoxGeometry(0.58, 0.42, 0.38), vitre, racine, 0, 0.34, 0.12);
  const objets = new Group();
  objets.position.set(0, 0.13, 0.12);
  racine.add(objets);
  const gobelet = maillage(peindre(new CylinderGeometry(0.07, 0.05, 0.18, segments(c, 10, 6), 1, true), NUANCIER_SCULPTURES[5]), peint, objets, -0.16, 0.09, 0);
  const paille = tige(new Vector3(0.0, 0, 0.02), new Vector3(0.06, 0.3, -0.04), 0.012, peint, objets, 5);
  peindre(paille.geometry, PALETTE.indice);
  const sachet = maillage(peindre(new IcosahedronGeometry(0.09, 0), NUANCIER_SCULPTURES[3]), peint, objets, 0.17, 0.08, 0);
  sachet.scale.set(1, 0.9, 0.5);
  maillage(new BoxGeometry(0.2, 0.012, 0.015), sceau, racine, 0, 0.1, 0.335);

  animer(racine, (s) => {
    gobelet.rotation.y = s * 0.5;
    sachet.rotation.y = -s * 0.4;
    parchemin.rotation.x = Math.sin(s * 0.8) * 0.05;
    cachet.rotation.z = Math.sin(s * 2) * 0.2;
  });
  return racine;
};

export default traitePlastique;
