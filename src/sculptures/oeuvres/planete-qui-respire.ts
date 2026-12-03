/** Une planète qui respire : une exoplanète océane sous son atmosphère qui gonfle et se dégonfle, entourée de molécules d'oxygène et d'eau, près de son étoile. */
import { Color, CylinderGeometry, Float32BufferAttribute, Group, IcosahedronGeometry, TorusGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, peindre, segments, tige } from '../outils';

const OCEAN = new Color(PALETTE.souvenir);
const TERRE = new Color('#9be38f');
const NUAGE = new Color(PALETTE.texte);

const planeteQuiRespire: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  const sol = matiere(PALETTE.texte, { vertexColors: true, roughness: 0.6 });
  const air = lueur(PALETTE.souvenir, 0.8, { transparent: true, opacity: 0.25, depthWrite: false });
  const oxygene = lueur('#ff8a5c', 1);

  maillage(new CylinderGeometry(0.36, 0.42, 0.07, segments(c, 16, 6)), socle, racine, 0, 0.035, 0);
  tige(new Vector3(0, 0.07, 0), new Vector3(0, 0.55, 0), 0.03, socle, racine);

  // La planète : océans, îles et bandes de nuages tirées de la graine.
  const Y = 0.86;
  const R = 0.26;
  const geo = new IcosahedronGeometry(R, c.leger ? 1 : 2);
  const pos = geo.getAttribute('position');
  const d1 = c.aleatoire() * 6;
  const d2 = c.aleatoire() * 6;
  const couleurs: number[] = [];
  for (let i = 0; i < pos.count; i += 3) {
    const x = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3 / R;
    const y = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3 / R;
    const z = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3 / R;
    const nuage = Math.sin(y * 9 + Math.sin(x * 3 + d1) * 2) > 0.75;
    const terre = Math.sin(x * 5 + d2) + Math.cos(z * 4 + y * 3) > 1;
    const t = nuage ? NUAGE : terre ? TERRE : OCEAN;
    for (let k = 0; k < 3; k++) couleurs.push(t.r, t.g, t.b);
  }
  geo.setAttribute('color', new Float32BufferAttribute(couleurs, 3));
  const planete = maillage(geo, sol, racine, 0, Y, 0);
  planete.rotation.z = 0.3;

  // L'atmosphère qui respire.
  const atmosphere = maillage(new IcosahedronGeometry(0.33, c.leger ? 1 : 2), air, racine, 0, Y, 0);

  // L'étoile voisine, en haut à gauche, et l'orbite.
  const etoile = maillage(new IcosahedronGeometry(0.08, 1), oxygene, racine, -0.4, 1.42, -0.1);
  const orbite = maillage(new TorusGeometry(0.46, 0.006, 3, segments(c, 48, 16)), air, racine, 0, Y, 0);
  orbite.rotation.x = Math.PI / 2 - 0.25;

  // Molécules : O₂ (deux atomes orange) et H₂O (un orange, deux blancs).
  const hydrogene = peindre(new IcosahedronGeometry(0.028, 0), PALETTE.texte);
  const atome = new IcosahedronGeometry(0.045, 1);
  const ronde = new Group();
  ronde.position.y = Y;
  ronde.rotation.x = -0.25;
  racine.add(ronde);
  const molecules = [0, 1, 2, 3].map((i) => {
    const m = new Group();
    const a = (i / 4) * Math.PI * 2;
    m.position.set(Math.cos(a) * 0.46, 0, Math.sin(a) * 0.46);
    ronde.add(m);
    if (i % 2 === 0) {
      maillage(atome, oxygene, m, -0.04, 0, 0);
      maillage(atome, oxygene, m, 0.04, 0, 0);
    } else {
      maillage(atome, oxygene, m);
      maillage(hydrogene, sol, m, -0.05, -0.035, 0);
      maillage(hydrogene, sol, m, 0.05, -0.035, 0);
    }
    return m;
  });

  animer(racine, (s) => {
    planete.rotation.y = s * 0.3;
    atmosphere.scale.setScalar(1 + Math.sin(s * 1.2) * 0.07);
    air.opacity = 0.22 + Math.sin(s * 1.2) * 0.06;
    ronde.rotation.y = s * 0.35;
    molecules.forEach((m, i) => (m.rotation.set(s * (0.8 + i * 0.2), s, 0)));
    etoile.scale.setScalar(1 + Math.sin(s * 2.5) * 0.08);
  });
  return racine;
};

export default planeteQuiRespire;
