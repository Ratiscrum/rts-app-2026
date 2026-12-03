/** Internet au dernier village : une antenne sur une colline au-dessus de trois cases, et les ondes du réseau qui s'en échappent. */
import { BoxGeometry, ConeGeometry, CylinderGeometry, Group, IcosahedronGeometry, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { NUANCIER_SCULPTURES, PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, peindre, segments, tige } from '../outils';

const internetDernierVillage: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle);
  const peint = matiere('#ffffff', { vertexColors: true });
  const acier = metal(PALETTE.texte, { metalness: 0.5, roughness: 0.35 });
  const onde = lueur(PALETTE.souvenir, 1.2);

  maillage(new CylinderGeometry(0.52, 0.56, 0.07, segments(c, 20, 8)), socle, racine, 0, 0.035, 0);
  // La colline.
  const colline = maillage(peindre(new SphereGeometry(0.46, segments(c, 14, 8), segments(c, 6, 4), 0, Math.PI * 2, 0, Math.PI / 2), NUANCIER_SCULPTURES[3]), peint, racine, 0, 0.07, 0);
  colline.scale.y = 0.42;

  // Trois cases au toit de chaume autour de la colline.
  const mur = peindre(new CylinderGeometry(0.08, 0.08, 0.12, segments(c, 8, 5)), PALETTE.texte);
  const chaume = peindre(new ConeGeometry(0.12, 0.12, segments(c, 8, 5)), PALETTE.reussite);
  const porte = peindre(new BoxGeometry(0.05, 0.07, 0.01), NUANCIER_SCULPTURES[5]);
  for (const [x, z, y] of [[-0.36, 0.26, 0.07], [0.38, 0.22, 0.07], [0.0, 0.38, 0.1]] as const) {
    maillage(mur, peint, racine, x, y + 0.06, z);
    maillage(chaume, peint, racine, x, y + 0.18, z);
    const p = maillage(porte, peint, racine, x * 1.05, y + 0.045, z + 0.08);
    p.lookAt(x * 3, y + 0.045, z * 3 + 0.3);
  }

  // Le pylône : quatre pieds qui convergent et des entretoises.
  const bas = 0.24;
  const haut = 1.12;
  const pieds = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => [new Vector3(x! * 0.12, bas, z! * 0.12), new Vector3(x! * 0.025, haut, z! * 0.025)] as const);
  for (const [a, b] of pieds) tige(a, b, 0.012, acier, racine, 4);
  for (const t of [0.25, 0.5, 0.75]) {
    const coins = pieds.map(([a, b]) => a.clone().lerp(b, t));
    for (let i = 0; i < 4; i++) tige(coins[i]!, coins[(i + 1) % 4]!, 0.007, acier, racine, 3);
  }
  tige(new Vector3(0, haut, 0), new Vector3(0, haut + 0.1, 0), 0.008, acier, racine, 4);
  const balise = maillage(new IcosahedronGeometry(0.035, 0), onde, racine, 0, haut + 0.12, 0);
  for (const s of [-1, 1]) maillage(new BoxGeometry(0.04, 0.12, 0.03), acier, racine, s * 0.06, haut - 0.05, 0);

  // Les ondes du réseau, comme une icône de Wi-Fi qui pulse.
  const arc = Math.PI / 2;
  const ondes = [0.13, 0.22, 0.31].map((r, i) => {
    const o = maillage(new TorusGeometry(r, 0.014, 3, segments(c, 12, 6), arc), onde, racine, 0, haut + 0.12, 0);
    o.rotation.z = Math.PI / 4;
    return { o, i };
  });

  animer(racine, (s) => {
    balise.scale.setScalar(1 + Math.sin(s * 5) * 0.2);
    for (const { o, i } of ondes) o.scale.setScalar(0.9 + Math.max(0, Math.sin(s * 2.4 - i * 0.9)) * 0.1);
  });
  return racine;
};

export default internetDernierVillage;
