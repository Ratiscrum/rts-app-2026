/** L'Afrique libérée de la polio : le continent doré se constelle de villages vaccinés, sous le compte-gouttes du vaccin oral. */
import { ConeGeometry, CylinderGeometry, ExtrudeGeometry, Group, IcosahedronGeometry, Shape, Vector2, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, segments, tige } from '../outils';

/** Contour simplifié de l'Afrique (x vers l'est, y vers le nord). */
const CONTOUR = [
  [-0.25, 0.42], [-0.05, 0.45], [0.1, 0.42], [0.2, 0.38], [0.3, 0.36], [0.33, 0.22], [0.42, 0.08], [0.5, 0.07],
  [0.38, -0.08], [0.32, -0.2], [0.3, -0.32], [0.2, -0.38], [0.12, -0.45], [0.02, -0.46], [-0.04, -0.38], [-0.08, -0.2],
  [-0.12, -0.05], [-0.1, 0.02], [-0.2, 0.04], [-0.32, 0.08], [-0.42, 0.15], [-0.44, 0.25], [-0.38, 0.36],
].map(([x, y]) => new Vector2(x! * 0.85 - 0.03, y! * 0.85));

function dedans(p: Vector2): boolean {
  let oui = false;
  for (let i = 0, j = CONTOUR.length - 1; i < CONTOUR.length; j = i++) {
    const a = CONTOUR[i]!;
    const b = CONTOUR[j]!;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) oui = !oui;
  }
  return oui;
}

const Y = 0.76;

const polioAfrique: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  const or = metal(PALETTE.reussite, { metalness: 0.5 });
  const flacon = matiere(PALETTE.texte, { roughness: 0.3 });
  const vaccin = lueur(PALETTE.souvenir, 1.1);

  maillage(new CylinderGeometry(0.46, 0.52, 0.07, segments(c, 20, 8)), socle, racine, 0, 0.035, 0);
  tige(new Vector3(0, 0.07, 0), new Vector3(0, Y - 0.3, 0), 0.03, or, racine);

  // Le continent et Madagascar.
  const relief = { depth: 0.05, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1 };
  maillage(new ExtrudeGeometry(new Shape(CONTOUR), relief), or, racine, 0, Y, -0.03);
  const ile = maillage(new IcosahedronGeometry(0.04, 0), or, racine, 0.36, Y - 0.27, 0);
  ile.scale.set(0.6, 1.3, 0.6);

  // Villages vaccinés : des points de lumière tirés à l'intérieur du contour.
  const villages: Group[] = [];
  const point = new IcosahedronGeometry(0.02, 0);
  const n = c.leger ? 12 : 20;
  while (villages.length < n) {
    const p = new Vector2(-0.4 + c.aleatoire() * 0.8, -0.4 + c.aleatoire() * 0.8);
    if (!dedans(p)) continue;
    const g = new Group();
    racine.add(g);
    maillage(point, vaccin, g, p.x, Y + p.y, 0.045);
    villages.push(g);
  }

  // Le compte-gouttes du vaccin oral, penché au-dessus du continent.
  const pipette = new Group();
  pipette.position.set(0.2, 1.36, 0.06);
  pipette.rotation.z = 0.5;
  racine.add(pipette);
  maillage(new CylinderGeometry(0.055, 0.055, 0.14, segments(c, 10, 6)), flacon, pipette, 0, 0.04, 0);
  maillage(new CylinderGeometry(0.04, 0.05, 0.05, segments(c, 10, 6)), or, pipette, 0, 0.13, 0);
  maillage(new ConeGeometry(0.03, 0.1, segments(c, 8, 4)), flacon, pipette, 0, -0.08, 0).rotation.x = Math.PI;
  const goutte = maillage(new IcosahedronGeometry(0.022, 1), vaccin, racine);
  const bec = new Vector3(0.2 + Math.sin(0.5) * 0.13, 1.36 - Math.cos(0.5) * 0.13, 0.06);

  // Trois enfants au pied du continent.
  const corps = new ConeGeometry(0.04, 0.14, segments(c, 6, 4));
  const tete = new IcosahedronGeometry(0.03, 0);
  [-0.3, 0.25, 0.36].forEach((x, i) => {
    const z = 0.28 + (i % 2) * 0.06;
    maillage(corps, or, racine, x, 0.14, z);
    maillage(tete, or, racine, x, 0.24, z);
  });

  animer(racine, (s) => {
    const k = (s * 0.8) % 1;
    goutte.position.set(bec.x, bec.y - k * 0.3, bec.z);
    goutte.scale.setScalar(k < 0.9 ? 1 : 0.4);
    const allumes = ((s * 4) % (n + 8));
    villages.forEach((v, i) => (v.visible = i < allumes));
  });
  return racine;
};

export default polioAfrique;
