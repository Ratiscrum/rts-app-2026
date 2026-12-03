/** Le premier vol de ligne électrique : un avion de ligne blanc et cyan, aux hélices électriques, en vol au-dessus d'un mât, sa batterie allumée. */
import { BoxGeometry, ConeGeometry, CylinderGeometry, Group, SphereGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, segments, tige } from '../outils';

const volElectrique: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle);
  const fuselage = metal(PALETTE.texte, { metalness: 0.35 });
  const aile = matiere(PALETTE.souvenir, { emissive: PALETTE.souvenir, emissiveIntensity: 0.15, metalness: 0.3 });
  const charge = lueur('#9be38f', 1);

  maillage(new CylinderGeometry(0.3, 0.36, 0.07, segments(c, 16, 6)), socle, racine, 0, 0.035, 0);
  tige(new Vector3(0, 0.07, 0), new Vector3(0, 0.78, 0), 0.025, socle, racine);

  // L'avion, de profil, nez vers la droite, légèrement cabré.
  const avion = new Group();
  avion.position.set(0, 0.88, 0);
  racine.add(avion);
  const r = 0.09;
  const tour = segments(c, 12, 6);
  const corps = maillage(new CylinderGeometry(r, r, 0.7, tour, 1, true), fuselage, avion);
  corps.rotation.z = Math.PI / 2;
  const nez = maillage(new SphereGeometry(r, tour, segments(c, 6, 3), 0, Math.PI * 2, 0, Math.PI / 2), fuselage, avion, 0.35, 0, 0);
  nez.rotation.z = -Math.PI / 2;
  nez.scale.set(1, 1.6, 1);
  const queue = maillage(new ConeGeometry(r, 0.26, tour, 1, true), fuselage, avion, -0.44, 0.02, 0);
  queue.rotation.z = Math.PI / 2;
  // Hublots et bande de batterie lumineuse.
  for (let i = 0; i < 7; i++) maillage(new BoxGeometry(0.03, 0.03, 0.01), aile, avion, -0.24 + i * 0.075, 0.03, r - 0.004);
  maillage(new BoxGeometry(0.5, 0.018, 0.01), charge, avion, 0.02, -0.03, r - 0.004);
  // Ailes, empennage.
  const voilure = maillage(new BoxGeometry(0.26, 0.022, 1.0), aile, avion, 0, -0.03, 0);
  voilure.rotation.y = 0.12;
  maillage(new BoxGeometry(0.12, 0.016, 0.34), aile, avion, -0.46, 0.03, 0);
  const derive = maillage(new BoxGeometry(0.16, 0.2, 0.016), aile, avion, -0.46, 0.12, 0);
  derive.rotation.z = -0.4;
  // Quatre moteurs électriques et leurs hélices.
  const helices: Group[] = [];
  for (const z of [-0.36, -0.18, 0.18, 0.36]) {
    const m = maillage(new CylinderGeometry(0.03, 0.035, 0.12, segments(c, 8, 5)), fuselage, avion, 0.1, -0.05, z);
    m.rotation.z = Math.PI / 2;
    const h = new Group();
    h.position.set(0.17, -0.05, z);
    avion.add(h);
    maillage(new BoxGeometry(0.01, 0.16, 0.02), charge, h);
    maillage(new BoxGeometry(0.01, 0.02, 0.16), charge, h);
    helices.push(h);
  }

  animer(racine, (s) => {
    avion.rotation.z = 0.08 + Math.sin(s * 0.8) * 0.05;
    avion.rotation.x = Math.sin(s * 0.6) * 0.08;
    avion.rotation.y = 0.5;
    avion.position.y = 0.9 + Math.sin(s * 1.1) * 0.04;
    helices.forEach((h, i) => (h.rotation.x = s * 12 + i));
  });
  return racine;
};

export default volElectrique;
