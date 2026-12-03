/** Le médecin de poche : un grand téléphone dont l'écran trace un battement de cœur, une croix de soin et un faisceau qui scanne. */
import { BoxGeometry, CylinderGeometry, ExtrudeGeometry, Group, ShapeGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, rectangleArrondi, segments, tige } from '../outils';

const ECG: [number, number][] = [
  [-0.2, 0], [-0.08, 0], [-0.05, 0.05], [-0.02, -0.02], [0.01, 0.17], [0.04, -0.1], [0.07, 0], [0.12, 0], [0.15, 0.04], [0.18, 0], [0.2, 0],
];

const medecinDePoche: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle);
  const coque = metal(PALETTE.texte, { metalness: 0.3, roughness: 0.35 });
  const ecran = matiere(PALETTE.socle, { emissive: PALETTE.souvenir, emissiveIntensity: 0.2, metalness: 0.5, roughness: 0.2 });
  const trait = lueur(PALETTE.souvenir, 1.3);

  maillage(new CylinderGeometry(0.38, 0.44, 0.07, segments(c, 16, 6)), socle, racine, 0, 0.035, 0);
  maillage(new BoxGeometry(0.4, 0.1, 0.24), socle, racine, 0, 0.12, 0);

  // Le téléphone debout, légèrement incliné en arrière.
  const tel = new Group();
  tel.position.set(0, 0.12, 0);
  tel.rotation.x = -0.12;
  racine.add(tel);
  const forme = new ExtrudeGeometry(rectangleArrondi(0.58, 1.18, 0.08), { depth: 0.06, bevelEnabled: false, curveSegments: segments(c, 4, 2) });
  maillage(forme, coque, tel, 0, 0.62, -0.03);
  maillage(new ShapeGeometry(rectangleArrondi(0.5, 1.02, 0.05), segments(c, 4, 2)), ecran, tel, 0, 0.64, 0.032);
  maillage(new BoxGeometry(0.12, 0.02, 0.01), socle, tel, 0, 1.17, 0.035);

  // La croix de soin.
  const croix = new Group();
  croix.position.set(0, 0.98, 0.04);
  tel.add(croix);
  maillage(new BoxGeometry(0.2, 0.07, 0.02), trait, croix);
  maillage(new BoxGeometry(0.07, 0.2, 0.02), trait, croix);

  // Le battement de cœur.
  for (let i = 0; i < ECG.length - 1; i++) {
    const [x0, y0] = ECG[i]!;
    const [x1, y1] = ECG[i + 1]!;
    tige(new Vector3(x0, 0.62 + y0, 0.04), new Vector3(x1, 0.62 + y1, 0.04), 0.009, trait, tel, 4);
  }

  // Trois pastilles : la toux, la peau, l'œil.
  [-0.14, 0, 0.14].forEach((x) => maillage(new CylinderGeometry(0.045, 0.045, 0.015, segments(c, 10, 6)), coque, tel, x, 0.32, 0.04).rotateX(Math.PI / 2));

  // Le faisceau qui scanne de haut en bas.
  const faisceau = maillage(new BoxGeometry(0.48, 0.012, 0.012), trait, tel, 0, 0.6, 0.05);

  animer(racine, (s) => {
    faisceau.position.y = 0.64 + Math.sin(s * 1.2) * 0.42;
    const k = 1 + Math.max(0, Math.sin(s * 4)) * 0.15;
    croix.scale.set(k, k, 1);
  });
  return racine;
};

export default medecinDePoche;
