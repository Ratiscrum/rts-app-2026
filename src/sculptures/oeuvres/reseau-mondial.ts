/** Le soleil ne se couche jamais : des câbles lumineux portent l'énergie de la face éclairée de la Terre vers sa face nocturne. */
import {
  BoxGeometry,
  CatmullRomCurve3,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  OctahedronGeometry,
  TubeGeometry,
  Vector3,
} from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, segments, tige } from '../outils';

const JOUR_MER = new Color(PALETTE.souvenir);
const JOUR_TERRE = new Color('#9be38f');
const NUIT_MER = new Color(PALETTE.socle);
const NUIT_TERRE = new Color('#c9b3ff');

/** Câbles : d'un point du côté jour (−x) à un point du côté nuit (+x). */
const CABLES: [Vector3, Vector3][] = [
  [new Vector3(-0.8, 0.5, 0.3), new Vector3(0.7, 0.55, 0.45)],
  [new Vector3(-0.9, -0.1, 0.4), new Vector3(0.85, 0, 0.5)],
  [new Vector3(-0.6, -0.4, -0.7), new Vector3(0.6, -0.35, -0.7)],
];

const reseauMondial: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  const globe = matiere(PALETTE.texte, { vertexColors: true, roughness: 0.6 });
  const courant = lueur(PALETTE.souvenir, 1.3);
  const soleil = lueur(PALETTE.reussite, 1);

  maillage(new CylinderGeometry(0.4, 0.46, 0.07, segments(c, 16, 6)), socle, racine, 0, 0.035, 0);
  tige(new Vector3(0.05, 0.07, 0), new Vector3(0.05, 0.6, 0), 0.03, socle, racine);

  // La Terre, moitié jour, moitié nuit.
  const R = 0.28;
  const centre = new Vector3(0.05, 0.86, 0);
  const geo = new IcosahedronGeometry(R, c.leger ? 1 : 2);
  const pos = geo.getAttribute('position');
  const d1 = c.aleatoire() * 6;
  const d2 = c.aleatoire() * 6;
  const couleurs: number[] = [];
  for (let i = 0; i < pos.count; i += 3) {
    const x = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3 / R;
    const y = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3 / R;
    const z = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3 / R;
    const terre = Math.sin(x * 4 + d1) + Math.cos(y * 3 + z * 4 + d2) + Math.sin(z * 5 - x * 2) > 0.6;
    const jour = x < 0.1;
    const t = jour ? (terre ? JOUR_TERRE : JOUR_MER) : terre ? NUIT_TERRE : NUIT_MER;
    for (let k = 0; k < 3; k++) couleurs.push(t.r, t.g, t.b);
  }
  geo.setAttribute('color', new Float32BufferAttribute(couleurs, 3));
  maillage(geo, globe, racine, centre.x, centre.y, centre.z);

  // Câbles en arc au-dessus des océans, panneaux côté jour, villes côté nuit.
  const Z = new Vector3(0, 0, 1);
  const courbes = CABLES.map(([a, b]) => {
    const da = a.clone().normalize();
    const db = b.clone().normalize();
    const points: Vector3[] = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const d = da.clone().lerp(db, t).normalize();
      points.push(d.multiplyScalar(R + 0.01 + Math.sin(t * Math.PI) * 0.08).add(centre));
    }
    const courbe = new CatmullRomCurve3(points);
    maillage(new TubeGeometry(courbe, segments(c, 24, 10), 0.011, 4), courant, racine);
    const panneau = maillage(new BoxGeometry(0.09, 0.06, 0.015), courant, racine);
    panneau.position.copy(centre).addScaledVector(da, R + 0.01);
    panneau.quaternion.setFromUnitVectors(Z, da);
    const ville = maillage(new OctahedronGeometry(0.03, 0), soleil, racine);
    ville.position.copy(centre).addScaledVector(db, R + 0.01);
    return courbe;
  });
  const impulsions = courbes.map((courbe) => ({ courbe, m: maillage(new OctahedronGeometry(0.03, 0), courant, racine) }));

  // Le Soleil, du côté du jour.
  const astre = new Group();
  astre.position.set(-0.38, 1.36, 0);
  racine.add(astre);
  maillage(new IcosahedronGeometry(0.1, c.leger ? 0 : 1), soleil, astre);
  const n = segments(c, 8, 5);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = maillage(new ConeGeometry(0.025, 0.07, 4), soleil, astre, Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0);
    r.rotation.z = a - Math.PI / 2;
  }

  animer(racine, (s) => {
    astre.rotation.z = s * 0.4;
    impulsions.forEach((p, i) => {
      p.m.position.copy(p.courbe.getPointAt((s * 0.35 + i / 3) % 1));
      p.m.rotation.y = s * 3;
    });
  });
  return racine;
};

export default reseauMondial;
