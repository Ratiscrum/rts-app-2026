/** Le blé qui résiste à la soif : une gerbe d'épis dorés qui ondule sur une terre craquelée, nourrie d'une seule goutte d'eau. */
import { CylinderGeometry, Group, LatheGeometry, OctahedronGeometry, TorusGeometry, Vector2, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, segments, tige } from '../outils';

const bleResistant: FabriqueSculpture = (c) => {
  const racine = new Group();
  const terre = metal(PALETTE.socle, { roughness: 0.8 });
  const ble = matiere(PALETTE.reussite, { emissive: PALETTE.reussite, emissiveIntensity: 0.15 });
  const fissure = lueur('#ff8a5c', 0.6);
  const eau = lueur(PALETTE.souvenir, 0.9, { transparent: true, opacity: 0.9 });

  // Terre sèche, craquelée de fissures orangées.
  maillage(new CylinderGeometry(0.44, 0.5, 0.07, segments(c, 16, 6)), terre, racine, 0, 0.035, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + c.aleatoire() * 0.4;
    const r0 = 0.12 + c.aleatoire() * 0.06;
    tige(new Vector3(Math.cos(a) * r0, 0.072, Math.sin(a) * r0), new Vector3(Math.cos(a + 0.3) * 0.42, 0.072, Math.sin(a + 0.3) * 0.42), 0.008, fissure, racine, 3);
  }
  const anneau = maillage(new TorusGeometry(0.12, 0.012, 3, segments(c, 24, 10)), eau, racine, 0, 0.075, 0);
  anneau.rotation.x = Math.PI / 2;

  // La gerbe : des tiges qui s'écartent, chacune portant un épi de grains.
  const grain = new OctahedronGeometry(0.028, 0);
  const n = segments(c, 9, 5);
  const epis: Group[] = [];
  for (let i = 0; i < n; i++) {
    const tigeGroupe = new Group();
    tigeGroupe.position.set((c.aleatoire() - 0.5) * 0.08, 0.07, (c.aleatoire() - 0.5) * 0.08);
    const a = (i / n) * Math.PI * 2;
    const inclinaison = 0.15 + c.aleatoire() * 0.22;
    tigeGroupe.rotation.set(Math.sin(a) * inclinaison, 0, -Math.cos(a) * inclinaison);
    racine.add(tigeGroupe);
    const h = 0.85 + c.aleatoire() * 0.25;
    tige(new Vector3(0, 0, 0), new Vector3(0, h, 0), 0.01, ble, tigeGroupe, 4);
    const epi = new Group();
    epi.position.y = h;
    tigeGroupe.add(epi);
    const rangs = segments(c, 6, 4);
    for (let k = 0; k < rangs; k++) {
      for (const s of [-1, 1]) {
        const g = maillage(grain, ble, epi, s * 0.022, k * 0.04, 0);
        g.scale.set(0.8, 1.4, 0.8);
        g.rotation.z = -s * 0.4;
      }
    }
    tige(new Vector3(0, rangs * 0.04, 0), new Vector3(0, rangs * 0.04 + 0.1, 0), 0.003, ble, epi, 3);
    epis.push(tigeGroupe);
  }

  // Une seule goutte d'eau, au pied de la gerbe.
  const profil: Vector2[] = [];
  const R = 0.07;
  for (let i = 0; i <= 5; i++) {
    const a = -Math.PI / 2 + (i / 5) * (Math.PI / 2);
    profil.push(new Vector2(Math.cos(a) * R, Math.sin(a) * R));
  }
  for (let k = 1; k <= 4; k++) profil.push(new Vector2(R * Math.pow(1 - k / 4, 1.4), (k / 4) * R * 1.8));
  const goutte = maillage(new LatheGeometry(profil, segments(c, 12, 6)), eau, racine, 0.28, 0.2, 0.22);

  animer(racine, (s) => {
    epis.forEach((e, i) => (e.rotation.y = Math.sin(s * 0.9 + i * 0.7) * 0.12));
    goutte.position.y = 0.2 + Math.sin(s * 1.6) * 0.04;
    goutte.rotation.y = s * 0.6;
  });
  return racine;
};

export default bleResistant;
