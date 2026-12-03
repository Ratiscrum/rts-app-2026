/** L'ordinateur qui dure trente ans : un portable ouvert dont les pièces flottent, démontées, autour d'un tournevis qui tourne. */
import { BoxGeometry, ConeGeometry, CylinderGeometry, Group, TorusGeometry } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { NUANCIER_SCULPTURES, PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, peindre, segments } from '../outils';

const ordinateur30Ans: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle);
  const peint = metal('#ffffff', { vertexColors: true, metalness: 0.3, roughness: 0.4 });
  const ecran = matiere(PALETTE.socle, { emissive: PALETTE.souvenir, emissiveIntensity: 0.3, metalness: 0.5, roughness: 0.2 });
  const lumiere = lueur(PALETTE.souvenir, 1.1);

  maillage(new CylinderGeometry(0.48, 0.52, 0.07, segments(c, 18, 8)), socle, racine, 0, 0.035, 0);

  // Le portable ouvert : clavier, écran et pavé tactile.
  const portable = new Group();
  portable.position.set(0, 0.07, 0.08);
  racine.add(portable);
  maillage(peindre(new BoxGeometry(0.7, 0.04, 0.44), PALETTE.texte), peint, portable, 0, 0.02, 0);
  const touche = peindre(new BoxGeometry(0.05, 0.012, 0.045), PALETTE.socle);
  for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) maillage(touche, peint, portable, -0.24 + i * 0.06, 0.045, -0.13 + j * 0.06);
  maillage(peindre(new BoxGeometry(0.16, 0.008, 0.09), PALETTE.socle), peint, portable, 0, 0.044, 0.13);
  const capot = new Group();
  capot.position.set(0, 0.04, -0.22);
  capot.rotation.x = -0.25;
  portable.add(capot);
  maillage(peindre(new BoxGeometry(0.7, 0.46, 0.03), PALETTE.texte), peint, capot, 0, 0.23, -0.015);
  maillage(new BoxGeometry(0.62, 0.38, 0.01), ecran, capot, 0, 0.24, 0.002);
  // Sur l'écran : une clé de réparation stylisée.
  maillage(new BoxGeometry(0.04, 0.2, 0.012), lumiere, capot, 0, 0.22, 0.008).rotation.z = 0.7;
  maillage(new TorusGeometry(0.045, 0.015, 3, segments(c, 8, 5)), lumiere, capot, 0.07, 0.3, 0.008);

  // Les pièces détachées qui flottent au-dessus : batterie, barrette de mémoire, ventilateur.
  const pieces: { g: Group; x: number; y: number; phase: number }[] = [];
  const piece = (x: number, y: number) => {
    const g = new Group();
    g.position.set(x, y, 0);
    racine.add(g);
    pieces.push({ g, x, y, phase: c.aleatoire() * Math.PI * 2 });
    return g;
  };
  const batterie = piece(-0.26, 0.92);
  maillage(peindre(new BoxGeometry(0.32, 0.13, 0.15), NUANCIER_SCULPTURES[3]), peint, batterie);
  maillage(new BoxGeometry(0.02, 0.06, 0.08), lumiere, batterie, 0.17, 0, 0);
  const memoire = piece(0.26, 1.02);
  maillage(peindre(new BoxGeometry(0.3, 0.1, 0.02), NUANCIER_SCULPTURES[2]), peint, memoire);
  for (let i = 0; i < 4; i++) maillage(peindre(new BoxGeometry(0.055, 0.05, 0.012), PALETTE.socle), peint, memoire, -0.1 + i * 0.066, 0.01, 0.014);
  maillage(new BoxGeometry(0.26, 0.012, 0.018), lumiere, memoire, 0, -0.055, 0);
  const ventilo = piece(0, 1.3);
  maillage(peindre(new TorusGeometry(0.13, 0.025, 4, segments(c, 12, 6)), PALETTE.texte), peint, ventilo);
  const helice = new Group();
  ventilo.add(helice);
  for (let i = 0; i < 4; i++) {
    const p = maillage(peindre(new BoxGeometry(0.11, 0.04, 0.01), NUANCIER_SCULPTURES[4]), peint, helice, Math.cos((i * Math.PI) / 2) * 0.06, Math.sin((i * Math.PI) / 2) * 0.06, 0);
    p.rotation.z = (i * Math.PI) / 2;
  }

  // Le tournevis, unique outil, pointé vers une vis du clavier.
  const tournevis = new Group();
  tournevis.position.set(0.38, 0.32, 0.3);
  tournevis.rotation.z = 0.5;
  racine.add(tournevis);
  const manche = maillage(peindre(new CylinderGeometry(0.035, 0.035, 0.18, segments(c, 6, 4)), NUANCIER_SCULPTURES[5]), peint, tournevis, 0, 0.14, 0);
  maillage(peindre(new CylinderGeometry(0.008, 0.008, 0.16, 4), PALETTE.texte), peint, manche, 0, -0.17, 0);
  maillage(new ConeGeometry(0.015, 0.03, 4), lumiere, manche, 0, -0.26, 0).rotation.x = Math.PI;

  animer(racine, (s) => {
    for (const p of pieces) p.g.position.y = p.y + Math.sin(s * 1.2 + p.phase) * 0.04;
    for (const p of pieces) p.g.rotation.y = Math.sin(s * 0.6 + p.phase) * 0.4;
    helice.rotation.z = s * 2;
    manche.rotation.y = s * 1.5;
  });
  return racine;
};

export default ordinateur30Ans;
