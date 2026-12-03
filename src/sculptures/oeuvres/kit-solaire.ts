/** Une lampe dans chaque maison : une maisonnette au panneau solaire, sa batterie qui se charge et trois ampoules allumées. */
import { BoxGeometry, CylinderGeometry, Group, IcosahedronGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { NUANCIER_SCULPTURES, PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, peindre, segments, tige } from '../outils';

const kitSolaire: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle);
  const peint = matiere('#ffffff', { vertexColors: true });
  const cellule = matiere(PALETTE.socle, { emissive: PALETTE.souvenir, emissiveIntensity: 0.25, metalness: 0.6, roughness: 0.25 });
  const lumiere = lueur(PALETTE.reussite, 1.1);

  maillage(new CylinderGeometry(0.5, 0.54, 0.07, segments(c, 18, 8)), socle, racine, 0, 0.035, 0);

  // La maison : murs clairs, toit orangé, porte et fenêtres allumées.
  const maison = new Group();
  maison.position.set(-0.08, 0.07, 0);
  racine.add(maison);
  maillage(peindre(new BoxGeometry(0.56, 0.42, 0.44), PALETTE.texte), peint, maison, 0, 0.21, 0);
  const toit = maillage(peindre(new CylinderGeometry(0.36, 0.36, 0.64, 3), NUANCIER_SCULPTURES[5]), peint, maison, 0, 0.53, 0);
  toit.rotation.order = 'YXZ';
  toit.rotation.set(-Math.PI / 2, Math.PI / 2, 0);
  toit.scale.set(1, 1, 0.6);
  maillage(peindre(new BoxGeometry(0.12, 0.22, 0.02), PALETTE.socle), peint, maison, 0.12, 0.11, 0.225);
  maillage(new BoxGeometry(0.14, 0.12, 0.02), lumiere, maison, -0.14, 0.25, 0.225);
  maillage(new BoxGeometry(0.02, 0.12, 0.14), lumiere, maison, -0.285, 0.25, 0);

  // Panneau solaire posé sur le pan du toit.
  const panneau = maillage(new BoxGeometry(0.4, 0.025, 0.24), cellule, maison, 0, 0.6, 0.17);
  panneau.rotation.x = 0.8;

  // La batterie, à côté de la maison, avec sa jauge.
  maillage(peindre(new BoxGeometry(0.16, 0.26, 0.14), PALETTE.souvenir), peint, racine, 0.36, 0.2, 0.1);
  maillage(peindre(new BoxGeometry(0.05, 0.03, 0.05), PALETTE.texte), peint, racine, 0.36, 0.345, 0.1);
  const barres = [0, 1, 2].map((i) => maillage(new BoxGeometry(0.1, 0.05, 0.02), lumiere, racine, 0.36, 0.12 + i * 0.07, 0.175));
  tige(new Vector3(0.28, 0.3, 0.1), new Vector3(0.2, 0.42, 0.05), 0.01, socle, racine, 4);

  // Trois ampoules qui se balancent au-dessus de la maison.
  const ampoules = [-0.32, 0, 0.32].map((x, i) => {
    const g = new Group();
    g.position.set(x, 1.5, 0.05);
    racine.add(g);
    tige(new Vector3(0, 0, 0), new Vector3(0, -0.3, 0), 0.006, socle, g, 4);
    maillage(new CylinderGeometry(0.035, 0.035, 0.06, segments(c, 8, 5)), socle, g, 0, -0.32, 0);
    const verre = maillage(new IcosahedronGeometry(0.075, c.leger ? 0 : 1), lumiere, g, 0, -0.41, 0);
    verre.scale.y = 1.15;
    return { g, phase: i * 1.3 + c.aleatoire() };
  });
  maillage(peindre(new BoxGeometry(0.96, 0.02, 0.02), PALETTE.socle), peint, racine, 0, 1.51, 0.05);
  for (const x of [-0.47, 0.47]) tige(new Vector3(x, 0.07, 0.05), new Vector3(x, 1.52, 0.05), 0.012, socle, racine, 5);

  animer(racine, (s) => {
    for (const a of ampoules) a.g.rotation.z = Math.sin(s * 1.4 + a.phase) * 0.12;
    const charge = (s * 0.3) % 1;
    barres.forEach((b, i) => b.scale.setScalar(charge * 3 > i ? 1 : 0.3));
  });
  return racine;
};

export default kitSolaire;
