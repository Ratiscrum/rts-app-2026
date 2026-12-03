/** Le virus arrêté en cent jours : un virus hérissé de pointes, enfermé dans une cage cyan, survolé par le drone qui livre le vaccin. */
import { BoxGeometry, CylinderGeometry, Group, IcosahedronGeometry, TorusGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, segments, tige } from '../outils';

const pandemieStoppee: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle);
  const virus = matiere('#ff8a5c', { emissive: '#ff8a5c', emissiveIntensity: 0.2 });
  const cage = lueur(PALETTE.souvenir, 0.9);
  const drone = metal(PALETTE.texte, { metalness: 0.4 });

  maillage(new CylinderGeometry(0.4, 0.46, 0.07, segments(c, 16, 6)), socle, racine, 0, 0.035, 0);

  // Le virus et ses pointes, au centre de la cage.
  const centre = new Vector3(0, 0.5, 0);
  const coeur = new Group();
  coeur.position.copy(centre);
  racine.add(coeur);
  const boule = new IcosahedronGeometry(0.16, 1);
  maillage(boule, virus, coeur);
  const sommets = new IcosahedronGeometry(1, 0).getAttribute('position');
  const vus = new Set<string>();
  for (let i = 0; i < sommets.count; i++) {
    const d = new Vector3().fromBufferAttribute(sommets, i).normalize();
    const cle = d.toArray().map((v) => v.toFixed(2)).join();
    if (vus.has(cle)) continue;
    vus.add(cle);
    tige(d.clone().multiplyScalar(0.14), d.clone().multiplyScalar(0.24), 0.012, virus, coeur, 4);
    const bout = maillage(new IcosahedronGeometry(0.03, 0), virus, coeur);
    bout.position.copy(d.multiplyScalar(0.25));
  }

  // La cage : trois anneaux qui se croisent autour du virus.
  const anneaux = new Group();
  anneaux.position.copy(centre);
  racine.add(anneaux);
  for (let i = 0; i < 3; i++) {
    const a = maillage(new TorusGeometry(0.36, 0.014, 4, segments(c, 36, 14)), cage, anneaux);
    a.rotation.set(Math.PI / 2, (i * Math.PI) / 3, 0);
  }
  tige(new Vector3(0, 0.07, 0), new Vector3(0, 0.14, 0), 0.03, cage, racine);

  // Le drone livreur : un corps, quatre hélices, une fiole de vaccin.
  const livreur = new Group();
  livreur.scale.setScalar(1.4);
  racine.add(livreur);
  maillage(new BoxGeometry(0.16, 0.05, 0.16), drone, livreur);
  const helices: ReturnType<typeof maillage>[] = [];
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    tige(new Vector3(0, 0, 0), new Vector3(x * 0.13, 0.02, z * 0.13), 0.008, drone, livreur, 4);
    const h = maillage(new BoxGeometry(0.14, 0.006, 0.02), cage, livreur, x * 0.13, 0.035, z * 0.13);
    helices.push(h);
  }
  maillage(new CylinderGeometry(0.025, 0.025, 0.09, segments(c, 8, 5)), cage, livreur, 0, -0.08, 0);

  animer(racine, (s) => {
    coeur.rotation.y = s * 0.3;
    coeur.scale.setScalar(0.92 + Math.sin(s * 2) * 0.06);
    anneaux.rotation.y = -s * 0.4;
    livreur.position.set(Math.cos(s * 0.6) * 0.2, 1.36 + Math.sin(s * 1.8) * 0.04, Math.sin(s * 0.6) * 0.2);
    livreur.rotation.y = -s * 0.6;
    helices.forEach((h, i) => (h.rotation.y = s * 14 + i));
  });
  return racine;
};

export default pandemieStoppee;
