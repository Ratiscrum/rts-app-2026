/** Le traducteur universel : des lunettes qui émettent des ondes, entre deux bulles de langues différentes qui échangent leur place. */
import { BoxGeometry, CircleGeometry, CylinderGeometry, DoubleSide, Group, OctahedronGeometry, TorusGeometry, Vector3, type Mesh } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, segments, tige } from '../outils';

const traducteurUniversel: FabriqueSculpture = (c) => {
  const racine = new Group();
  const cadre = metal(PALETTE.texte, { metalness: 0.5, roughness: 0.25 });
  const verre = matiere(PALETTE.souvenir, {
    transparent: true,
    opacity: 0.5,
    emissive: PALETTE.souvenir,
    emissiveIntensity: 0.5,
    roughness: 0.05,
    side: DoubleSide,
  });
  const onde = lueur(PALETTE.souvenir, 1.2, { transparent: true, opacity: 0.8 });
  const bulle = lueur('#ff9de2', 0.9);

  maillage(new CylinderGeometry(0.26, 0.32, 0.07, segments(c, 16, 6)), cadre, racine, 0, 0.035, 0);
  tige(new Vector3(0, 0.07, 0), new Vector3(0, 0.74, 0), 0.022, cadre, racine);

  // Lunettes.
  const y = 0.8;
  const tour = segments(c, 28, 10);
  for (const s of [-1, 1]) {
    maillage(new TorusGeometry(0.2, 0.035, segments(c, 8, 4), tour), cadre, racine, s * 0.27, y, 0);
    maillage(new CircleGeometry(0.19, tour), verre, racine, s * 0.27, y, 0);
    maillage(new BoxGeometry(0.035, 0.045, 0.5), cadre, racine, s * 0.48, y + 0.04, -0.25);
  }
  maillage(new TorusGeometry(0.065, 0.03, 6, segments(c, 10, 6), Math.PI), cadre, racine, 0, y + 0.02, 0);

  // Ondes qui partent des verres.
  const ondes: Mesh[] = [0, 1, 2].map(() => maillage(new TorusGeometry(0.4, 0.01, 3, segments(c, 40, 14)), onde, racine, 0, y, 0.02));

  // Deux bulles de langues : un losange et un rond, qui tournent autour des lunettes.
  const bulles = new Group();
  bulles.position.y = y + 0.42;
  racine.add(bulles);
  const signe = maillage(new OctahedronGeometry(0.08, 0), bulle, bulles, -0.32, 0, 0);
  const mot = maillage(new CylinderGeometry(0.07, 0.07, 0.04, segments(c, 10, 6)), bulle, bulles, 0.32, 0, 0);
  mot.rotation.x = Math.PI / 2;

  animer(racine, (s) => {
    ondes.forEach((o, i) => {
      const k = (s * 0.45 + i / 3) % 1;
      o.scale.setScalar(0.6 + k * 0.75);
    });
    onde.opacity = 0.35 + Math.sin(s * 3) * 0.25;
    bulles.rotation.y = s * 0.8;
    signe.rotation.y = s * 2;
    bulles.position.y = y + 0.42 + Math.sin(s * 1.5) * 0.04;
  });
  return racine;
};

export default traducteurUniversel;
