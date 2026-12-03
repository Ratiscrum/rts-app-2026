/** Les potagers sur les toits : un immeuble cyan coiffé d'un potager en bacs, salades, tomates et blé, qui ondule au vent. */
import { BoxGeometry, CylinderGeometry, Group, IcosahedronGeometry, OctahedronGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, maillage, matiere, metal, peindre, segments, tige } from '../outils';

const fermesSurLesToits: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle);
  const immeuble = matiere(PALETTE.souvenir, { emissive: PALETTE.souvenir, emissiveIntensity: 0.12 });
  const clair = metal(PALETTE.texte, { metalness: 0.3, emissive: PALETTE.texte, emissiveIntensity: 0.15 });
  const plantes = matiere('#ffffff', { vertexColors: true, roughness: 0.6 });

  maillage(new CylinderGeometry(0.44, 0.5, 0.07, segments(c, 16, 6)), socle, racine, 0, 0.035, 0);

  // L'immeuble et ses fenêtres.
  const L = 0.74;
  const P = 0.54;
  const H = 0.68;
  maillage(new BoxGeometry(L, H, P), immeuble, racine, 0, 0.07 + H / 2, 0);
  for (let e = 0; e < 4; e++) {
    for (let f = 0; f < 4; f++) {
      maillage(new BoxGeometry(0.11, 0.09, 0.01), clair, racine, -0.27 + f * 0.18, 0.18 + e * 0.15, P / 2 + 0.005);
    }
  }
  const toit = 0.07 + H;
  maillage(new BoxGeometry(L + 0.04, 0.03, P + 0.04), clair, racine, 0, toit + 0.015, 0);

  // Trois bacs de terre : salades, tomates, blé.
  const sommet = toit + 0.03;
  const bacs = [-0.16, 0, 0.16];
  for (const z of bacs) maillage(peindre(new BoxGeometry(0.64, 0.07, 0.12), '#ff8a5c'), plantes, racine, 0, sommet + 0.035, z);
  const pousses: Group[] = [];
  const sol = sommet + 0.07;
  const n = segments(c, 5, 3);
  for (let i = 0; i < n; i++) {
    const x = -0.24 + (i / (n - 1)) * 0.48;
    // Salade.
    const salade = new Group();
    salade.position.set(x, sol, 0.16);
    racine.add(salade);
    const feuilles = maillage(peindre(new IcosahedronGeometry(0.06, 0), '#9be38f'), plantes, salade, 0, 0.04, 0);
    feuilles.scale.set(1, 0.7, 1);
    feuilles.rotation.y = c.aleatoire() * Math.PI;
    pousses.push(salade);
    // Tomates sur tuteur.
    const plant = new Group();
    plant.position.set(x, sol, 0);
    racine.add(plant);
    tige(new Vector3(0, 0, 0), new Vector3(0, 0.22, 0), 0.008, clair, plant, 4);
    maillage(peindre(new OctahedronGeometry(0.05, 0), '#9be38f'), plantes, plant, 0, 0.14, 0).scale.set(1, 1.6, 1);
    for (let k = 0; k < 2; k++) {
      maillage(peindre(new IcosahedronGeometry(0.03, 0), '#ff8a5c'), plantes, plant, (k - 0.5) * 0.06, 0.08 + k * 0.08 + c.aleatoire() * 0.02, 0.03);
    }
    pousses.push(plant);
    // Blé.
    const epi = new Group();
    epi.position.set(x, sol, -0.16);
    racine.add(epi);
    for (const dx of [-0.03, 0.03]) {
      const h = 0.22 + c.aleatoire() * 0.06;
      tige(new Vector3(dx, 0, 0), new Vector3(dx, h, 0), 0.006, clair, epi, 3);
      maillage(peindre(new OctahedronGeometry(0.022, 0), PALETTE.reussite), plantes, epi, dx, h, 0).scale.set(1, 2.2, 1);
    }
    pousses.push(epi);
  }

  animer(racine, (s) => {
    pousses.forEach((p, i) => {
      p.rotation.z = Math.sin(s * 1.4 + i * 0.6) * 0.08;
      p.rotation.x = Math.sin(s * 1.1 + i) * 0.04;
    });
  });
  return racine;
};

export default fermesSurLesToits;
