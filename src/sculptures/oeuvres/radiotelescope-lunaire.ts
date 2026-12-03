/** Le télescope de la face cachée : une grande antenne posée au fond d'un cratère lunaire, qui recueille les ondes du ciel. */
import { CylinderGeometry, DoubleSide, Group, IcosahedronGeometry, LatheGeometry, SphereGeometry, TorusGeometry, Vector2, Vector3, type Mesh } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, segments, tige } from '../outils';

/** Profil du cratère : fond plat, rebord relevé, pente extérieure. */
const CRATERE = [
  [0, 0.08],
  [0.3, 0.08],
  [0.42, 0.11],
  [0.5, 0.19],
  [0.54, 0.17],
  [0.58, 0.07],
].map(([x, y]) => new Vector2(x, y));

const radiotelescopeLunaire: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  const lune = matiere(PALETTE.texte, { roughness: 0.8, side: DoubleSide });
  const antenne = matiere(PALETTE.souvenir, { roughness: 0.4, emissive: PALETTE.souvenir, emissiveIntensity: 0.15, side: DoubleSide });
  const signal = lueur(PALETTE.indice, 1.3, { transparent: true, opacity: 0.8 });

  maillage(new CylinderGeometry(0.58, 0.58, 0.07, segments(c, 20, 8)), socle, racine, 0, 0.035, 0);
  maillage(new LatheGeometry(CRATERE, segments(c, 20, 8)), lune, racine);
  for (let i = 0; i < 3; i++) {
    const a = c.aleatoire() * Math.PI * 2;
    const r = 0.15 + c.aleatoire() * 0.12;
    const petit = maillage(new TorusGeometry(0.05, 0.012, 3, segments(c, 10, 6)), lune, racine, Math.cos(a) * r, 0.085, Math.sin(a) * r);
    petit.rotation.x = Math.PI / 2;
  }

  // Pied et monture.
  tige(new Vector3(0, 0.08, 0), new Vector3(0, 0.5, 0), 0.035, socle, racine);

  // La parabole, inclinée, qui pivote lentement.
  const monture = new Group();
  monture.position.y = 0.5;
  racine.add(monture);
  const parabole = new Group();
  parabole.rotation.x = 0.4;
  monture.add(parabole);
  const P = 0.4;
  const bol = maillage(new SphereGeometry(P, segments(c, 20, 10), 5, 0, Math.PI * 2, 0, 0.9), antenne, parabole, 0, P, 0);
  bol.rotation.x = Math.PI;
  maillage(new TorusGeometry(P * Math.sin(0.9), 0.012, 4, segments(c, 28, 12)), socle, parabole, 0, P - P * Math.cos(0.9), 0).rotation.x = Math.PI / 2;
  const foyer = new Vector3(0, P * 0.5, 0);
  const bord = P * Math.sin(0.9);
  const hauteurBord = P - P * Math.cos(0.9);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    tige(new Vector3(Math.cos(a) * bord, hauteurBord, Math.sin(a) * bord), foyer, 0.008, socle, parabole, 4);
  }
  const recepteur = maillage(new IcosahedronGeometry(0.04, 0), signal, parabole, foyer.x, foyer.y + 0.02, foyer.z);

  // Les ondes du ciel qui descendent vers la parabole.
  const ondes: Mesh[] = [0, 1, 2].map(() => {
    const o = maillage(new TorusGeometry(0.25, 0.01, 3, segments(c, 32, 12)), signal, parabole);
    o.rotation.x = Math.PI / 2;
    return o;
  });

  animer(racine, (s) => {
    monture.rotation.y = Math.sin(s * 0.3) * 0.6;
    ondes.forEach((o, i) => {
      const k = (s * 0.4 + i / 3) % 1;
      o.position.y = 0.65 - k * 0.4;
      o.scale.setScalar(1 - k * 0.7);
    });
    recepteur.scale.setScalar(1 + Math.sin(s * 5) * 0.25);
  });
  return racine;
};

export default radiotelescopeLunaire;
