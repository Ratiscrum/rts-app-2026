/** La ville sans marche : une rampe douce qui monte en lacets jusqu'à une terrasse, un ascenseur vitré qui fait la navette et un panneau qui parle. */
import { BoxGeometry, CylinderGeometry, Group, TorusGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, segments, tige } from '../outils';

const villeSansMarche: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle);
  const ville = matiere(PALETTE.souvenir, { emissive: PALETTE.souvenir, emissiveIntensity: 0.12 });
  const clair = metal(PALETTE.texte, { metalness: 0.4 });
  const signal = lueur(PALETTE.reussite, 1);

  maillage(new CylinderGeometry(0.48, 0.54, 0.07, segments(c, 16, 6)), socle, racine, 0, 0.035, 0);

  // La terrasse d'arrivée, au fond, sur un bloc.
  const haut = 0.62;
  maillage(new BoxGeometry(0.54, haut - 0.07, 0.34), ville, racine, 0.17, 0.07 + (haut - 0.07) / 2, -0.23);
  maillage(new BoxGeometry(0.56, 0.03, 0.36), clair, racine, 0.17, haut + 0.015, -0.23);

  // La rampe en deux lacets, avec sa main courante.
  const volees: [Vector3, Vector3][] = [
    [new Vector3(-0.4, 0.07, 0.3), new Vector3(0.3, 0.32, 0.3)],
    [new Vector3(0.3, 0.32, 0.1), new Vector3(-0.04, 0.62, 0.1)],
  ];
  volees.forEach(([a, b]) => {
    const d = new Vector3().subVectors(b, a);
    const plat = Math.abs(d.x);
    const plan = maillage(new BoxGeometry(plat, 0.025, 0.11), ville, racine);
    plan.position.copy(a).addScaledVector(d, 0.5);
    plan.rotation.z = Math.atan2(d.y, d.x) + (d.x < 0 ? Math.PI : 0);
    plan.scale.x = d.length() / plat;
    const z = a.z + 0.055;
    tige(new Vector3(a.x, a.y + 0.12, z), new Vector3(b.x, b.y + 0.12, z), 0.008, signal, racine, 4);
    for (const p of [a, b]) tige(new Vector3(p.x, p.y, z), new Vector3(p.x, p.y + 0.12, z), 0.006, clair, racine, 4);
  });
  // Paliers : entre les deux lacets, puis devant la terrasse.
  maillage(new BoxGeometry(0.14, 0.025, 0.31), ville, racine, 0.36, 0.32, 0.2);
  maillage(new BoxGeometry(0.1, 0.25, 0.1), clair, racine, 0.36, 0.195, 0.2);
  maillage(new BoxGeometry(0.14, 0.025, 0.21), ville, racine, -0.1, 0.62, 0.04);

  // L'ascenseur vitré, à gauche : une cage et une cabine qui monte et descend.
  const xA = -0.38;
  const zA = -0.2;
  const hCage = 1.0;
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    tige(new Vector3(xA + dx * 0.12, 0.07, zA + dz * 0.12), new Vector3(xA + dx * 0.12, 0.07 + hCage, zA + dz * 0.12), 0.012, clair, racine, 4);
  }
  maillage(new BoxGeometry(0.27, 0.03, 0.27), clair, racine, xA, 0.07 + hCage, zA);
  const cabine = new Group();
  racine.add(cabine);
  maillage(new BoxGeometry(0.2, 0.24, 0.2), ville, cabine, 0, 0.12, 0);
  maillage(new BoxGeometry(0.14, 0.16, 0.01), signal, cabine, 0, 0.13, 0.102);

  // Le panneau qui parle : un écran et ses ondes sonores.
  const panneau = new Group();
  panneau.position.set(0.25, haut + 0.03, -0.25);
  racine.add(panneau);
  tige(new Vector3(0, 0, 0), new Vector3(0, 0.42, 0), 0.015, clair, panneau);
  maillage(new BoxGeometry(0.24, 0.16, 0.03), clair, panneau, 0, 0.5, 0);
  maillage(new BoxGeometry(0.2, 0.12, 0.01), signal, panneau, 0, 0.5, 0.017);
  const ondes = [0, 1, 2].map((k) => {
    const o = maillage(new TorusGeometry(0.05 + k * 0.045, 0.008, 3, segments(c, 12, 6), Math.PI * 0.6), signal, panneau, 0.14, 0.5, 0.02);
    o.rotation.z = -Math.PI * 0.3;
    return o;
  });

  animer(racine, (s) => {
    const k = 0.5 - Math.cos(s * 0.7) * 0.5;
    cabine.position.set(xA, 0.07 + k * (hCage - 0.3), zA);
    ondes.forEach((o, i) => {
      const t = (s * 1.2 - i * 0.3) % 1;
      o.scale.setScalar(0.85 + (t < 0 ? t + 1 : t) * 0.3);
    });
  });
  return racine;
};

export default villeSansMarche;
