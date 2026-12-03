/** L'Accord de Paris : la Terre flotte au-dessus d'une ronde de pays qui se tiennent la main. */
import { Color, ConeGeometry, CylinderGeometry, Float32BufferAttribute, Group, IcosahedronGeometry, TorusGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, segments, tige } from '../outils';

const OCEAN = new Color(PALETTE.souvenir);
const TERRE = new Color('#9be38f');
const GLACE = new Color(PALETTE.texte);

const accordDeParis: FabriqueSculpture = (c) => {
  const racine = new Group();
  const globe = matiere(PALETTE.texte, { vertexColors: true, roughness: 0.6 });
  const or = metal(PALETTE.reussite, { metalness: 0.5 });
  const lien = lueur(PALETTE.reussite, 1.1);
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });

  maillage(new CylinderGeometry(0.44, 0.5, 0.07, segments(c, 20, 8)), socle, racine, 0, 0.035, 0);
  tige(new Vector3(0, 0.07, 0), new Vector3(0, 0.62, 0), 0.03, socle, racine);

  // Terre : facettes colorées, continents tirés de la graine (le décalage change la géographie).
  const geo = new IcosahedronGeometry(0.3, c.leger ? 1 : 2);
  const pos = geo.getAttribute('position');
  const d1 = c.aleatoire() * 6;
  const d2 = c.aleatoire() * 6;
  const couleurs: number[] = [];
  for (let i = 0; i < pos.count; i += 3) {
    const x = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3 / 0.3;
    const y = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3 / 0.3;
    const z = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3 / 0.3;
    const relief = Math.sin(x * 4 + d1) + Math.cos(y * 3 + z * 4 + d2) + Math.sin(z * 5 - x * 2);
    const teinte = Math.abs(y) > 0.82 ? GLACE : relief > 0.6 ? TERRE : OCEAN;
    for (let k = 0; k < 3; k++) couleurs.push(teinte.r, teinte.g, teinte.b);
  }
  geo.setAttribute('color', new Float32BufferAttribute(couleurs, 3));
  const terre = maillage(geo, globe, racine, 0, 0.98, 0);
  terre.rotation.z = 0.41;

  // Ronde : des silhouettes reliées par un anneau de lumière à hauteur des mains.
  const ronde = new Group();
  racine.add(ronde);
  const n = c.leger ? 10 : 14;
  const R = 0.44;
  const corps = new ConeGeometry(0.045, 0.2, segments(c, 6, 4));
  const tete = new IcosahedronGeometry(0.035, 0);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    maillage(corps, or, ronde, Math.cos(a) * R, 0.17, Math.sin(a) * R);
    maillage(tete, or, ronde, Math.cos(a) * R, 0.31, Math.sin(a) * R);
  }
  const mains = maillage(new TorusGeometry(R, 0.012, 4, segments(c, 48, 16)), lien, ronde, 0, 0.22, 0);
  mains.rotation.x = Math.PI / 2;
  const halo = maillage(new TorusGeometry(0.4, 0.008, 3, segments(c, 48, 16)), lien, racine, 0, 0.98, 0);
  halo.rotation.x = Math.PI / 2;

  animer(racine, (s) => {
    terre.rotation.y = s * 0.3;
    ronde.rotation.y = -s * 0.15;
    halo.rotation.y = s * 0.5;
    halo.rotation.x = Math.PI / 2 + Math.sin(s * 0.7) * 0.25;
  });
  return racine;
};

export default accordDeParis;
