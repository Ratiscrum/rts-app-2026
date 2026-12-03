/** Le bouclier planétaire : une sonde pousse de côté un astéroïde dont la trajectoire, déviée, passe à côté de la Terre. */
import { BoxGeometry, CylinderGeometry, DodecahedronGeometry, Group, IcosahedronGeometry, OctahedronGeometry, TorusGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { NUANCIER_SCULPTURES, PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, peindre, segments, tige } from '../outils';

const bouclierPlanetaire: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle);
  const peint = matiere('#ffffff', { vertexColors: true });
  const flamme = lueur(PALETTE.reussite, 1.3);
  const halo = lueur(PALETTE.souvenir, 0.8, { transparent: true, opacity: 0.7 });

  maillage(new CylinderGeometry(0.44, 0.5, 0.07, segments(c, 18, 8)), socle, racine, 0, 0.035, 0);

  // La Terre sur sa tige : océans cyan, continents verts, atmosphère.
  const centreTerre = new Vector3(-0.2, 0.48, 0.05);
  tige(new Vector3(-0.2, 0.07, 0.05), centreTerre, 0.02, socle, racine, 5);
  const terre = new Group();
  terre.position.copy(centreTerre);
  terre.rotation.z = 0.4;
  racine.add(terre);
  maillage(peindre(new IcosahedronGeometry(0.27, c.leger ? 1 : 2), PALETTE.souvenir), peint, terre);
  const continent = peindre(new IcosahedronGeometry(0.1, 0), NUANCIER_SCULPTURES[3]);
  for (let i = 0; i < 6; i++) {
    const d = new Vector3(c.aleatoire() - 0.5, (c.aleatoire() - 0.5) * 1.2, c.aleatoire() - 0.5).normalize();
    const m = maillage(continent, peint, terre, d.x * 0.24, d.y * 0.24, d.z * 0.24);
    m.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), d);
    m.scale.set(0.8 + c.aleatoire() * 0.6, 0.6 + c.aleatoire() * 0.5, 0.35);
  }
  const anneau = maillage(new TorusGeometry(0.33, 0.01, 3, segments(c, 24, 12)), halo, racine, centreTerre.x, centreTerre.y, centreTerre.z);
  anneau.rotation.x = 1.2;

  // L'astéroïde et la sonde qui le pousse.
  const caillou = new Group();
  caillou.position.set(0.26, 1.22, 0);
  racine.add(caillou);
  const roche = maillage(peindre(new DodecahedronGeometry(0.15, 0), NUANCIER_SCULPTURES[4]), peint, caillou);
  roche.scale.set(1.15, 0.9, 1);
  const sonde = new Group();
  sonde.position.set(-0.24, 0.06, 0);
  caillou.add(sonde);
  maillage(peindre(new BoxGeometry(0.1, 0.08, 0.08), PALETTE.texte), peint, sonde);
  for (const s of [-1, 1]) maillage(peindre(new BoxGeometry(0.03, 0.01, 0.16), PALETTE.socle), peint, sonde, 0, 0, s * 0.13);
  const jet = maillage(new CylinderGeometry(0, 0.035, 0.14, 5), flamme, sonde, -0.12, 0, 0);
  jet.rotation.z = Math.PI / 2;

  // La trajectoire déviée : des pointillés qui filent à droite de la Terre.
  const pointille = new OctahedronGeometry(0.018, 0);
  const courbe = (t: number) => new Vector3(0.26 + t * 0.18, 1.22 - t * 0.95, t * 0.25);
  const points = Array.from({ length: segments(c, 8, 5) }, () => maillage(pointille, flamme, racine));

  animer(racine, (s) => {
    terre.rotation.y = s * 0.3;
    roche.rotation.set(s * 0.4, s * 0.6, 0);
    jet.scale.set(1, 0.8 + Math.abs(Math.sin(s * 9)) * 0.4, 1);
    points.forEach((p, i) => {
      const t = ((i + 0.6) / points.length + s * 0.08) % 1;
      p.position.copy(courbe(t));
      p.scale.setScalar(1 - t * 0.5);
    });
  });
  return racine;
};

export default bouclierPlanetaire;
