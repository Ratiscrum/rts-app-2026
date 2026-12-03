/** La réserve mondiale de semences : une montagne enneigée percée d'une entrée dorée et lumineuse, gardienne d'une graine qui germe. */
import { BoxGeometry, ConeGeometry, CylinderGeometry, Group, OctahedronGeometry, SphereGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, segments, tige } from '../outils';

const VERT = '#9be38f';

const svalbard: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  const neige = matiere(PALETTE.texte, { roughness: 0.7 });
  const or = metal(PALETTE.reussite, { metalness: 0.6, roughness: 0.3 });
  const vie = lueur(VERT, 0.8);

  maillage(new CylinderGeometry(0.48, 0.54, 0.07, segments(c, 16, 6)), socle, racine, 0, 0.035, 0);

  // Montagne gelée à facettes.
  const montagne = maillage(new ConeGeometry(0.5, 0.78, segments(c, 9, 6), 2), neige, racine, 0, 0.07 + 0.39, -0.04);
  montagne.rotation.y = c.aleatoire() * Math.PI;

  // L'entrée : un coin doré qui sort de la pente, son sommet lumineux et sa porte.
  const entree = new Group();
  entree.position.set(0, 0.07, 0.36);
  entree.rotation.x = -0.12;
  racine.add(entree);
  maillage(new BoxGeometry(0.22, 0.46, 0.34), or, entree, 0, 0.23, 0);
  maillage(new BoxGeometry(0.2, 0.16, 0.012), vie, entree, 0, 0.36, 0.172);
  maillage(new BoxGeometry(0.22, 0.012, 0.34), vie, entree, 0, 0.465, 0);
  maillage(new BoxGeometry(0.1, 0.17, 0.012), socle, entree, 0, 0.1, 0.172);

  // Graine dorée qui germe au-dessus de la montagne.
  const graine = new Group();
  racine.add(graine);
  maillage(new SphereGeometry(0.1, segments(c, 10, 6), segments(c, 7, 4)), or, graine).scale.set(1, 1.35, 0.8);
  tige(new Vector3(0, 0.12, 0), new Vector3(0, 0.24, 0), 0.012, vie, graine, 5);
  for (const sens of [-1, 1]) {
    const feuille = maillage(new SphereGeometry(0.07, 6, 3), vie, graine, sens * 0.06, 0.25, 0);
    feuille.scale.set(1, 0.3, 0.5);
    feuille.rotation.z = sens * 0.5;
  }

  // Flocons qui tombent autour.
  const flocon = new OctahedronGeometry(0.02, 0);
  const flocons = [0, 1, 2, 3, 4].map((i) => ({
    m: maillage(flocon, neige, racine),
    x: -0.44 + i * 0.22,
    z: (c.aleatoire() - 0.5) * 0.4,
    phase: c.aleatoire(),
  }));
  const pied = new Vector3(0, 1.17, 0);

  animer(racine, (s) => {
    graine.position.set(pied.x, pied.y + Math.sin(s * 1.3) * 0.03, pied.z);
    graine.rotation.y = s * 0.5;
    flocons.forEach((f) => {
      const k = (s * 0.18 + f.phase) % 1;
      f.m.position.set(f.x + Math.sin(s + f.phase * 6) * 0.03, 1.45 - k * 0.95, f.z);
      f.m.rotation.y = s * 2;
    });
  });
  return racine;
};

export default svalbard;
