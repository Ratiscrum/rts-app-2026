/** La tempête solaire de 2041 : le Soleil crache une éruption, une sonde donne l'alerte et la Terre s'abrite sous son bouclier magnétique. */
import { BoxGeometry, Color, CylinderGeometry, Float32BufferAttribute, Group, IcosahedronGeometry, OctahedronGeometry, TorusGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, peindre, segments, tige } from '../outils';

const OCEAN = new Color(PALETTE.souvenir);
const TERRE = new Color('#9be38f');
const GLACE = new Color(PALETTE.texte);

const tempeteSolaire: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  const globe = matiere(PALETTE.texte, { vertexColors: true, roughness: 0.6 });
  const soleil = lueur(PALETTE.reussite, 1.1);
  const bouclier = lueur(PALETTE.souvenir, 1.2, { transparent: true, opacity: 0.45, depthWrite: false });

  maillage(new CylinderGeometry(0.44, 0.5, 0.07, segments(c, 18, 8)), socle, racine, 0, 0.035, 0);

  // Le Soleil et sa boucle d'éruption, tournée vers la Terre.
  const S = new Vector3(-0.34, 1.22, -0.05);
  tige(new Vector3(S.x, 0.07, S.z), new Vector3(S.x, S.y - 0.15, S.z), 0.025, socle, racine);
  const astre = new Group();
  astre.position.copy(S);
  racine.add(astre);
  maillage(new IcosahedronGeometry(0.17, c.leger ? 0 : 1), soleil, astre);
  const eruption = maillage(new TorusGeometry(0.09, 0.022, 4, segments(c, 12, 6), Math.PI), soleil, racine, S.x + 0.15, S.y - 0.06, S.z);
  eruption.rotation.z = -0.9;

  // La Terre et son bouclier.
  const T = new Vector3(0.3, 0.62, 0.05);
  tige(new Vector3(T.x, 0.07, T.z), new Vector3(T.x, T.y - 0.12, T.z), 0.025, socle, racine);
  const R = 0.13;
  const geo = new IcosahedronGeometry(R, c.leger ? 1 : 2);
  const pos = geo.getAttribute('position');
  const d = c.aleatoire() * 6;
  const couleurs: number[] = [];
  for (let i = 0; i < pos.count; i += 3) {
    const x = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3 / R;
    const y = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3 / R;
    const z = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3 / R;
    const relief = Math.sin(x * 4 + d) + Math.cos(y * 3 + z * 4) + Math.sin(z * 5 - x * 2);
    const t = Math.abs(y) > 0.82 ? GLACE : relief > 0.6 ? TERRE : OCEAN;
    for (let k = 0; k < 3; k++) couleurs.push(t.r, t.g, t.b);
  }
  geo.setAttribute('color', new Float32BufferAttribute(couleurs, 3));
  const terre = maillage(geo, globe, racine, T.x, T.y, T.z);
  terre.rotation.z = 0.41;
  const bulle = maillage(new IcosahedronGeometry(0.25, 1), bouclier, racine, T.x, T.y, T.z);
  const lignes = [0.6, -0.6].map((a) => {
    const l = maillage(new TorusGeometry(0.2, 0.008, 3, segments(c, 24, 10)), bouclier, racine, T.x, T.y, T.z);
    l.rotation.set(0, a, 0);
    return l;
  });

  // La sonde sentinelle entre les deux, qui clignote.
  const sonde = new Group();
  sonde.position.set(0.14, 1.06, 0.2);
  sonde.rotation.set(0.3, -0.4, 0);
  racine.add(sonde);
  maillage(peindre(new BoxGeometry(0.11, 0.11, 0.11), PALETTE.texte), globe, sonde);
  for (const s of [-1, 1]) {
    maillage(peindre(new BoxGeometry(0.2, 0.012, 0.12), PALETTE.souvenir), globe, sonde, s * 0.16, 0, 0);
    maillage(peindre(new BoxGeometry(0.06, 0.012, 0.012), PALETTE.texte), globe, sonde, s * 0.085, 0, 0);
  }
  tige(new Vector3(0, 0.055, 0), new Vector3(0, 0.12, 0), 0.007, socle, sonde, 4);
  const alerte = maillage(new OctahedronGeometry(0.035, 0), soleil, sonde, 0, 0.14, 0);

  // Les particules de l'éruption, arrêtées par le bouclier.
  const direction = T.clone().sub(S);
  const portee = direction.length() - 0.25 - 0.17;
  direction.normalize();
  const particules = [0, 1, 2, 3].map((i) => ({
    decalage: new Vector3(0, (i - 1.5) * 0.04, (i % 2) * 0.06 - 0.03),
    m: maillage(new OctahedronGeometry(0.025, 0), soleil, racine),
  }));

  animer(racine, (s) => {
    astre.rotation.z = s * 0.3;
    eruption.scale.setScalar(1 + Math.sin(s * 2) * 0.15);
    terre.rotation.y = s * 0.4;
    particules.forEach((p, i) => {
      const k = (s * 0.45 + i / 4) % 1;
      p.m.position.copy(S).addScaledVector(direction, 0.17 + k * portee).add(p.decalage);
      p.m.scale.setScalar(k > 0.85 ? (1 - k) / 0.15 : 1);
    });
    const choc = (s * 0.45) % 0.25;
    bouclier.opacity = 0.4 + (choc > 0.2 ? 0.2 : 0);
    bulle.rotation.y = s * 0.2;
    lignes.forEach((l, i) => (l.rotation.x = Math.sin(s + i) * 0.2));
    alerte.scale.setScalar(Math.sin(s * 6) > 0 ? 1.3 : 0.6);
  });
  return racine;
};

export default tempeteSolaire;
