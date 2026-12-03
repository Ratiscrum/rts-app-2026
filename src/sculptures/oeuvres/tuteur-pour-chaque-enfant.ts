/** Un tuteur pour chaque enfant : un écolier à son pupitre, livre ouvert, et un petit tuteur lumineux qui lui explique dans une bulle. */
import { BoxGeometry, CapsuleGeometry, CylinderGeometry, ExtrudeGeometry, Group, IcosahedronGeometry, SphereGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { NUANCIER_SCULPTURES, PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, peindre, rectangleArrondi, segments, tige } from '../outils';

const tuteurPourChaqueEnfant: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle);
  const peint = matiere('#ffffff', { vertexColors: true });
  const tuteur = lueur(PALETTE.souvenir, 1);
  const point = lueur(PALETTE.reussite, 1.2);

  maillage(new CylinderGeometry(0.5, 0.54, 0.07, segments(c, 18, 8)), socle, racine, 0, 0.035, 0);

  // Le pupitre et le livre ouvert.
  const bois = NUANCIER_SCULPTURES[5];
  maillage(peindre(new BoxGeometry(0.5, 0.04, 0.32), bois), peint, racine, 0.1, 0.5, 0.12);
  for (const [x, z] of [[-0.12, 0], [0.32, 0], [-0.12, 0.25], [0.32, 0.25]] as const) maillage(peindre(new BoxGeometry(0.04, 0.43, 0.04), bois), peint, racine, x, 0.285, z);
  for (const s of [-1, 1]) {
    const page = maillage(peindre(new BoxGeometry(0.16, 0.012, 0.2), PALETTE.texte), peint, racine, 0.1 + s * 0.08, 0.535, 0.14);
    page.rotation.z = s * -0.18;
  }
  maillage(peindre(new BoxGeometry(0.34, 0.01, 0.22), PALETTE.indice), peint, racine, 0.1, 0.522, 0.14);

  // L'écolier, debout derrière son pupitre, face à nous.
  const enfant = new Group();
  enfant.position.set(0.1, 0.07, -0.18);
  racine.add(enfant);
  const n = segments(c, 8, 5);
  for (const s of [-1, 1]) maillage(peindre(new CapsuleGeometry(0.045, 0.22, 2, n), PALETTE.socle), peint, enfant, s * 0.06, 0.16, 0);
  maillage(peindre(new CapsuleGeometry(0.12, 0.2, 2, segments(c, 10, 6)), NUANCIER_SCULPTURES[3]), peint, enfant, 0, 0.48, 0);
  for (const s of [-1, 1]) tige(new Vector3(s * 0.12, 0.56, 0), new Vector3(s * 0.08, 0.48, 0.24), 0.035, peint, enfant, n).geometry = peindre(new CylinderGeometry(0.035, 0.035, 0.27, n), NUANCIER_SCULPTURES[3]);
  maillage(peindre(new SphereGeometry(0.14, segments(c, 12, 8), segments(c, 8, 5)), PALETTE.reussite), peint, enfant, 0, 0.82, 0);
  maillage(peindre(new SphereGeometry(0.145, segments(c, 12, 8), 4, 0, Math.PI * 2, 0, 0.9), PALETTE.socle), peint, enfant, 0, 0.83, -0.01);
  for (const s of [-1, 1]) maillage(peindre(new BoxGeometry(0.025, 0.04, 0.02), PALETTE.socle), peint, enfant, s * 0.05, 0.8, 0.13);

  // Le tuteur : une petite sphère lumineuse avec deux yeux, et sa bulle d'explication.
  const t = new Group();
  t.position.set(-0.32, 1.0, 0.05);
  racine.add(t);
  maillage(new IcosahedronGeometry(0.11, c.leger ? 0 : 1), tuteur, t);
  for (const s of [-1, 1]) maillage(peindre(new BoxGeometry(0.025, 0.045, 0.02), PALETTE.socle), peint, t, s * 0.04, 0.02, 0.1);
  const bulle = new Group();
  bulle.position.set(-0.02, 0.3, 0);
  t.add(bulle);
  maillage(peindre(new ExtrudeGeometry(rectangleArrondi(0.36, 0.18, 0.06), { depth: 0.04, bevelEnabled: false, curveSegments: segments(c, 3, 2) }), PALETTE.texte), peint, bulle, 0, 0, -0.02);
  maillage(peindre(new CylinderGeometry(0.0, 0.04, 0.08, 3), PALETTE.texte), peint, bulle, 0.05, -0.12, 0).rotation.z = Math.PI;
  const points = [-0.1, 0, 0.1].map((x) => maillage(new IcosahedronGeometry(0.025, 0), point, bulle, x, 0, 0.03));

  animer(racine, (s) => {
    t.position.y = 1.0 + Math.sin(s * 1.5) * 0.04;
    t.rotation.y = Math.sin(s * 0.7) * 0.3;
    points.forEach((p, i) => p.scale.setScalar(1 + Math.max(0, Math.sin(s * 4 - i * 0.9)) * 0.5));
    enfant.rotation.y = Math.sin(s * 0.5) * 0.08;
  });
  return racine;
};

export default tuteurPourChaqueEnfant;
