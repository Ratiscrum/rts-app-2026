/** La Khan Academy : un ordinateur portable qui joue une leçon, coiffé d'une toque de diplômé, entouré de signes de calcul. */
import { BoxGeometry, CylinderGeometry, Group, IcosahedronGeometry, Shape, ShapeGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, segments, tige } from '../outils';

const khanAcademy: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  const or = metal(PALETTE.reussite, { metalness: 0.6, roughness: 0.3 });
  const clair = matiere(PALETTE.texte);
  const ecran = lueur(PALETTE.souvenir, 0.45);

  maillage(new CylinderGeometry(0.46, 0.52, 0.07, segments(c, 16, 6)), socle, racine, 0, 0.035, 0);

  // Ordinateur portable.
  maillage(new BoxGeometry(0.72, 0.04, 0.42), or, racine, 0, 0.09, 0.1);
  maillage(new BoxGeometry(0.62, 0.006, 0.2), clair, racine, 0, 0.113, 0.06);
  maillage(new BoxGeometry(0.18, 0.006, 0.1), clair, racine, 0, 0.113, 0.24);
  const ouvert = new Group();
  ouvert.position.set(0, 0.1, -0.1);
  ouvert.rotation.x = -0.22;
  racine.add(ouvert);
  maillage(new BoxGeometry(0.72, 0.5, 0.03), or, ouvert, 0, 0.25, 0);
  maillage(new BoxGeometry(0.64, 0.42, 0.006), ecran, ouvert, 0, 0.26, 0.016);
  const lecture = new Shape();
  lecture.moveTo(-0.06, -0.08);
  lecture.lineTo(0.1, 0);
  lecture.lineTo(-0.06, 0.08);
  lecture.closePath();
  maillage(new ShapeGeometry(lecture), clair, ouvert, 0, 0.29, 0.021);
  maillage(new BoxGeometry(0.52, 0.014, 0.004), clair, ouvert, 0, 0.1, 0.021);
  const progression = maillage(new BoxGeometry(0.52, 0.02, 0.006), or, ouvert, 0, 0.1, 0.023);

  // Toque de diplômé.
  const toque = new Group();
  toque.rotation.x = 0.3;
  racine.add(toque);
  maillage(new CylinderGeometry(0.13, 0.15, 0.1, segments(c, 12, 6)), or, toque, 0, 0, 0);
  maillage(new BoxGeometry(0.4, 0.025, 0.4), or, toque, 0, 0.06, 0).rotation.y = Math.PI / 4;
  maillage(new IcosahedronGeometry(0.025, 0), clair, toque, 0, 0.085, 0);
  tige(new Vector3(0, 0.085, 0), new Vector3(0.27, 0.07, 0), 0.008, clair, toque, 4);
  tige(new Vector3(0.27, 0.07, 0), new Vector3(0.27, -0.1, 0), 0.008, clair, toque, 4);
  maillage(new CylinderGeometry(0.012, 0.03, 0.07, 6), clair, toque, 0.27, -0.12, 0);

  // Signes « + », « − », « × » qui flottent.
  const signes = [
    { x: -0.42, y: 0.85, a: 0 },
    { x: 0.44, y: 0.95, a: Math.PI / 4 },
    { x: -0.38, y: 1.3, a: 0 },
  ].map((p, i) => {
    const g = new Group();
    g.position.set(p.x, p.y, 0.1);
    g.rotation.z = p.a;
    racine.add(g);
    maillage(new BoxGeometry(0.12, 0.03, 0.03), ecran, g);
    if (i !== 2) maillage(new BoxGeometry(0.03, 0.12, 0.03), ecran, g);
    return { g, y: p.y, phase: c.aleatoire() * 6 };
  });

  animer(racine, (s) => {
    toque.position.set(0, 1.02 + Math.sin(s * 1.2) * 0.04, -0.05);
    toque.rotation.y = s * 0.5;
    const k = (s * 0.15) % 1;
    progression.scale.x = 0.05 + 0.95 * k;
    progression.position.x = -0.26 * (1 - progression.scale.x);
    signes.forEach((p) => (p.g.position.y = p.y + Math.sin(s * 1.5 + p.phase) * 0.04));
  });
  return racine;
};

export default khanAcademy;
