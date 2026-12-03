/** Le solaire bon marché : un soleil qui nourrit un panneau, devant un graphique de prix qui dégringole. */
import { BoxGeometry, ConeGeometry, CylinderGeometry, Group, IcosahedronGeometry, OctahedronGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, segments, tige } from '../outils';

const PRIX = [0.95, 0.75, 0.6, 0.5, 0.42];

const solaireBonMarche: FabriqueSculpture = (c) => {
  const racine = new Group();
  const cellule = matiere(PALETTE.socle, { emissive: PALETTE.souvenir, emissiveIntensity: 0.12, metalness: 0.6, roughness: 0.25 });
  const clair = metal(PALETTE.texte, { metalness: 0.4, roughness: 0.4 });
  const soleil = lueur(PALETTE.reussite, 0.9);
  const socle = metal(PALETTE.pierre, { metalness: 0.5, roughness: 0.4 });

  maillage(new CylinderGeometry(0.4, 0.46, 0.07, segments(c, 16, 6)), socle, racine, 0, 0.035, 0);

  // Graphique : le prix du solaire qui baisse année après année.
  PRIX.forEach((h, i) => maillage(new BoxGeometry(0.1, h, 0.06), clair, racine, -0.32 + i * 0.16, 0.07 + h / 2, -0.34));
  const fleche = maillage(new ConeGeometry(0.06, 0.12, 4), soleil, racine, 0.42, 0.6, -0.34);
  fleche.rotation.z = -Math.PI * 0.75;

  // Panneau incliné vers le ciel, sur deux pieds.
  const panneau = new Group();
  panneau.position.set(0, 0.3, 0.16);
  panneau.rotation.x = 0.6;
  racine.add(panneau);
  maillage(new BoxGeometry(0.86, 0.035, 0.52), cellule, panneau);
  for (let i = 1; i < 6; i++) maillage(new BoxGeometry(0.012, 0.04, 0.52), clair, panneau, -0.43 + i * (0.86 / 6), 0, 0);
  for (let j = 1; j < 3; j++) maillage(new BoxGeometry(0.86, 0.04, 0.012), clair, panneau, 0, 0, -0.26 + j * (0.52 / 3));
  for (const s of [-1, 1]) tige(new Vector3(s * 0.3, 0.07, 0.22), new Vector3(s * 0.3, 0.28, 0.16), 0.018, socle, racine);

  // Soleil et rayons.
  const astre = new Group();
  astre.position.set(0, 1.3, -0.05);
  racine.add(astre);
  maillage(new IcosahedronGeometry(0.14, c.leger ? 0 : 1), soleil, astre);
  const rayons = segments(c, 10, 6);
  for (let i = 0; i < rayons; i++) {
    const a = (i / rayons) * Math.PI * 2;
    const r = maillage(new ConeGeometry(0.03, 0.1, 4), soleil, astre, Math.cos(a) * 0.21, Math.sin(a) * 0.21, 0);
    r.rotation.z = a - Math.PI / 2;
  }

  // Grains de lumière qui tombent du soleil vers le panneau.
  const grain = new OctahedronGeometry(0.025, 0);
  const grains = [-0.25, 0, 0.25].map((x) => ({ x, m: maillage(grain, soleil, racine) }));

  animer(racine, (s) => {
    astre.rotation.z = s * 0.4;
    astre.scale.setScalar(1 + Math.sin(s * 2) * 0.04);
    grains.forEach((g, i) => {
      const k = (s * 0.6 + i / 3) % 1;
      g.m.position.set(g.x * k, 1.12 - k * 0.6, -0.05 + k * 0.18);
    });
  });
  return racine;
};

export default solaireBonMarche;
