/** La première femme sur la Lune : une astronaute sur le sol lunaire, sa première empreinte lumineuse et la glace du pôle Sud. */
import { BoxGeometry, CapsuleGeometry, CylinderGeometry, Group, IcosahedronGeometry, OctahedronGeometry, SphereGeometry, TorusGeometry } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { NUANCIER_SCULPTURES, PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, segments } from '../outils';

const premiereFemmeLune: FabriqueSculpture = (c) => {
  const racine = new Group();
  const lune = matiere(NUANCIER_SCULPTURES[4], { roughness: 0.9, metalness: 0 });
  const combinaison = matiere(PALETTE.texte, { roughness: 0.6 });
  const visiere = lueur(PALETTE.reussite, 0.7, { metalness: 0.6, roughness: 0.2 });
  const glace = lueur(PALETTE.souvenir, 0.9);

  // Le sol lunaire et ses cratères.
  maillage(new CylinderGeometry(0.52, 0.56, 0.07, segments(c, 20, 8)), lune, racine, 0, 0.035, 0);
  for (const [x, z, r] of [[0.3, 0.25, 0.09], [-0.32, -0.2, 0.12], [0.28, -0.3, 0.07]] as const) {
    const cratere = maillage(new TorusGeometry(r, 0.022, 3, segments(c, 12, 6)), lune, racine, x, 0.072, z);
    cratere.rotation.x = Math.PI / 2;
  }

  // Les empreintes lumineuses, la plus récente devant.
  const empreintes = [[-0.06, 0.38], [0.1, 0.3], [-0.04, 0.2]].map(([x, z], i) => {
    const e = maillage(new BoxGeometry(0.06, 0.012, 0.12), glace, racine, x, 0.076, z);
    e.rotation.y = 0.2 * (i % 2 ? 1 : -1);
    return e;
  });

  // Cristaux de glace du pôle Sud.
  const cristaux = new Group();
  cristaux.position.set(-0.34, 0.07, 0.16);
  racine.add(cristaux);
  for (let i = 0; i < 4; i++) {
    const h = 0.12 + c.aleatoire() * 0.1;
    const cr = maillage(new OctahedronGeometry(0.05, 0), glace, cristaux, (c.aleatoire() - 0.5) * 0.16, h / 2, (c.aleatoire() - 0.5) * 0.14);
    cr.scale.set(0.7, h / 0.1, 0.7);
    cr.rotation.y = c.aleatoire() * Math.PI;
  }

  // L'astronaute, de face, un bras levé.
  const a = new Group();
  a.position.set(0.04, 0.07, -0.02);
  racine.add(a);
  const n = segments(c, 8, 5);
  for (const s of [-1, 1]) {
    maillage(new CapsuleGeometry(0.07, 0.32, 2, n), combinaison, a, s * 0.09, 0.22, 0);
    maillage(new BoxGeometry(0.13, 0.07, 0.2), combinaison, a, s * 0.09, 0.035, 0.03);
  }
  maillage(new CapsuleGeometry(0.17, 0.26, 3, segments(c, 10, 6)), combinaison, a, 0, 0.66, 0);
  maillage(new BoxGeometry(0.28, 0.36, 0.14), combinaison, a, 0, 0.7, -0.2);
  maillage(new BoxGeometry(0.12, 0.08, 0.02), glace, a, 0, 0.72, 0.17);
  const brasBas = maillage(new CapsuleGeometry(0.055, 0.3, 2, n), combinaison, a, -0.22, 0.6, 0);
  brasBas.rotation.z = -0.25;
  const brasLeve = new Group();
  brasLeve.position.set(0.2, 0.82, 0);
  a.add(brasLeve);
  maillage(new CapsuleGeometry(0.055, 0.3, 2, n), combinaison, brasLeve, 0, 0.17, 0);
  maillage(new SphereGeometry(0.07, n, 4), combinaison, brasLeve, 0, 0.36, 0);
  maillage(new SphereGeometry(0.19, segments(c, 12, 8), segments(c, 8, 5)), combinaison, a, 0, 1.08, 0);
  const visage = maillage(new IcosahedronGeometry(0.15, c.leger ? 0 : 1), visiere, a, 0, 1.07, 0.11);
  visage.scale.set(1, 0.75, 0.7);

  animer(racine, (s) => {
    a.position.y = 0.07 + Math.abs(Math.sin(s * 1.6)) * 0.025;
    brasLeve.rotation.z = -0.35 + Math.sin(s * 2.2) * 0.25;
    cristaux.rotation.y = s * 0.3;
    empreintes.forEach((e, i) => e.scale.setScalar(1 + Math.max(0, Math.sin(s * 2 - i)) * 0.15));
  });
  return racine;
};

export default premiereFemmeLune;
