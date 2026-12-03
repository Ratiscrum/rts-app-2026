/** Le traité de la haute mer : une baleine dorée nage au-dessus des vagues du large et souffle son jet d'écume. */
import { ConeGeometry, CylinderGeometry, Group, IcosahedronGeometry, SphereGeometry } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, segments } from '../outils';

const hauteMer: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  const or = metal(PALETTE.reussite, { metalness: 0.45 });
  const eau = matiere(PALETTE.souvenir, { emissive: PALETTE.souvenir, emissiveIntensity: 0.15, roughness: 0.2 });
  const ecume = lueur(PALETTE.texte, 0.9);

  maillage(new CylinderGeometry(0.5, 0.54, 0.07, segments(c, 24, 8)), socle, racine, 0, 0.035, 0);

  // L'océan : un disque d'eau hérissé de vagues.
  maillage(new CylinderGeometry(0.48, 0.48, 0.04, segments(c, 24, 8)), eau, racine, 0, 0.09, 0);
  const vagues = new Group();
  racine.add(vagues);
  const crete = new ConeGeometry(0.07, 0.12, 4);
  const n = segments(c, 18, 10);
  for (let anneau = 0; anneau < 2; anneau++) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + anneau * 0.2;
      const r = anneau === 0 ? 0.4 : 0.24;
      const v = maillage(crete, eau, vagues, Math.cos(a) * r, 0.14, Math.sin(a) * r);
      v.rotation.y = -a;
      v.rotation.z = 0.35;
      v.scale.y = 0.7 + c.aleatoire() * 0.6;
    }
  }

  // La baleine, tournée de profil, tête vers +x.
  const baleine = new Group();
  baleine.scale.setScalar(0.92);
  racine.add(baleine);
  const corps = maillage(new SphereGeometry(0.2, segments(c, 12, 8), segments(c, 8, 5)), or, baleine);
  corps.scale.set(2, 0.95, 1);
  const pedoncule = maillage(new ConeGeometry(0.1, 0.26, segments(c, 8, 5)), or, baleine, -0.44, 0.07, 0);
  pedoncule.rotation.z = Math.PI / 2 - 0.45;
  const queue = new Group();
  queue.position.set(-0.53, 0.14, 0);
  baleine.add(queue);
  for (const cote of [-1, 1]) {
    const lobe = maillage(new IcosahedronGeometry(0.08, 0), or, queue, -0.02, 0.0, cote * 0.08);
    lobe.scale.set(0.7, 0.25, 1.3);
    lobe.rotation.y = cote * 0.4;
  }
  for (const cote of [-1, 1]) {
    const nageoire = maillage(new IcosahedronGeometry(0.08, 0), or, baleine, 0.1, -0.12, cote * 0.19);
    nageoire.scale.set(1.2, 0.2, 0.6);
    nageoire.rotation.set(cote * 0.5, 0, -0.5);
    maillage(new IcosahedronGeometry(0.018, 0), ecume, baleine, 0.29, 0.0, cote * 0.15);
  }

  // Le souffle : des gouttes qui montent et s'ouvrent en gerbe.
  const souffle = Array.from({ length: segments(c, 10, 6) }, () => ({
    m: maillage(new IcosahedronGeometry(0.02, 0), ecume, racine),
    a: c.aleatoire() * Math.PI * 2,
    d: c.aleatoire(),
  }));

  animer(racine, (s) => {
    const y = 0.68 + Math.sin(s * 0.9) * 0.05;
    baleine.position.set(0, y, 0);
    baleine.rotation.z = Math.sin(s * 0.9 + 1) * 0.08;
    queue.rotation.z = Math.sin(s * 1.8) * 0.25;
    souffle.forEach(({ m, a, d }) => {
      const k = (s * 0.7 + d) % 1;
      m.position.set(0.22 + Math.cos(a) * k * 0.12, y + 0.2 + k * 0.45 - k * k * 0.15, Math.sin(a) * k * 0.12);
      m.scale.setScalar(1 - k * 0.6);
    });
    vagues.rotation.y = s * 0.1;
  });
  return racine;
};

export default hauteMer;
