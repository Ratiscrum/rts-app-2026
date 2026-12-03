/** Le village lunaire : des dômes reliés par des tunnels sur le sol gris de la Lune, une serre où pousse la salade, un rover et un mât d'énergie. */
import { BoxGeometry, CylinderGeometry, Group, IcosahedronGeometry, OctahedronGeometry, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, segments, tige } from '../outils';

const villageLunaire: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  const habitat = matiere(PALETTE.texte, { roughness: 0.6 });
  const verre = lueur(PALETTE.souvenir, 0.7, { transparent: true, opacity: 0.55 });
  const salade = matiere('#9be38f', { roughness: 0.5 });

  maillage(new CylinderGeometry(0.54, 0.58, 0.07, segments(c, 20, 8)), socle, racine, 0, 0.035, 0);
  maillage(new CylinderGeometry(0.53, 0.53, 0.03, segments(c, 20, 8)), habitat, racine, 0, 0.085, 0);
  const sol = 0.1;
  for (let i = 0; i < 4; i++) {
    const a = c.aleatoire() * Math.PI * 2;
    const r = 0.3 + c.aleatoire() * 0.15;
    const cratere = maillage(new TorusGeometry(0.045, 0.012, 3, segments(c, 10, 6)), habitat, racine, Math.cos(a) * r, sol, Math.sin(a) * r);
    cratere.rotation.x = Math.PI / 2;
  }

  // Les dômes d'habitation, avec un hublot lumineux, et la serre.
  const n = segments(c, 16, 8);
  const domes: [number, number, number][] = [
    [-0.18, -0.15, 0.25],
    [-0.32, 0.24, 0.16],
  ];
  for (const [x, z, r] of domes) {
    maillage(new SphereGeometry(r, n, Math.round(n / 3), 0, Math.PI * 2, 0, Math.PI / 2), habitat, racine, x, sol, z);
    maillage(new TorusGeometry(r * 0.3, 0.012, 3, 8), verre, racine, x, sol + r * 0.55, z + r * 0.82).rotation.x = -0.6;
  }
  const serre = new Vector3(0.22, sol, 0.18);
  maillage(new SphereGeometry(0.24, n, Math.round(n / 3), 0, Math.PI * 2, 0, Math.PI / 2), verre, racine, serre.x, serre.y, serre.z);
  maillage(new TorusGeometry(0.24, 0.012, 3, n), habitat, racine, serre.x, sol + 0.01, serre.z).rotation.x = Math.PI / 2;
  const salades = [
    [-0.08, -0.06],
    [0.07, -0.07],
    [0, 0.05],
    [-0.1, 0.07],
    [0.1, 0.06],
  ].map(([dx, dz]) => {
    const s = maillage(new IcosahedronGeometry(0.045, 0), salade, racine, serre.x + dx!, sol + 0.04, serre.z + dz!);
    s.scale.y = 0.7;
    return s;
  });

  // Tunnels entre les modules.
  tige(new Vector3(-0.18, sol + 0.04, -0.15), new Vector3(serre.x, sol + 0.04, serre.z), 0.04, habitat, racine, 6);
  tige(new Vector3(-0.18, sol + 0.04, -0.15), new Vector3(-0.32, sol + 0.04, 0.24), 0.04, habitat, racine, 6);

  // Glace extraite du sous-sol.
  for (const [x, z, s] of [
    [0.36, -0.25, 1],
    [0.43, -0.12, 0.7],
    [0.28, -0.36, 0.6],
  ] as const) {
    const g = maillage(new OctahedronGeometry(0.06 * s, 0), verre, racine, x, sol + 0.05 * s, z);
    g.scale.y = 1.5;
  }

  // Le mât : panneaux solaires et balise, au-dessus du grand dôme.
  const M = new Vector3(0.02, sol, -0.32);
  tige(M, M.clone().setY(1.05), 0.018, socle, racine);
  const panneaux = new Group();
  panneaux.position.set(M.x, 0.85, M.z);
  panneaux.rotation.x = -0.35;
  racine.add(panneaux);
  for (const s of [-1, 1]) maillage(new BoxGeometry(0.3, 0.18, 0.015), verre, panneaux, s * 0.17, 0, 0);
  const balise = maillage(new IcosahedronGeometry(0.035, 0), verre, racine, M.x, 1.08, M.z);

  // Le rover qui fait le tour du village.
  const rover = new Group();
  racine.add(rover);
  maillage(new BoxGeometry(0.1, 0.04, 0.07), habitat, rover, 0, 0.05, 0);
  for (const [x, z] of [
    [-0.035, -0.04],
    [0.035, -0.04],
    [-0.035, 0.04],
    [0.035, 0.04],
  ]) {
    maillage(new CylinderGeometry(0.018, 0.018, 0.015, 6), socle, rover, x!, 0.02, z!).rotation.x = Math.PI / 2;
  }

  animer(racine, (s) => {
    const a = s * 0.35;
    rover.position.set(Math.cos(a) * 0.43, sol, Math.sin(a) * 0.43);
    rover.rotation.y = -a - Math.PI / 2;
    panneaux.rotation.y = Math.sin(s * 0.3) * 0.3;
    balise.scale.setScalar(Math.sin(s * 3) > 0 ? 1.3 : 0.8);
    salades.forEach((m, i) => m.scale.setScalar(0.9 + Math.sin(s * 1.2 + i) * 0.1));
  });
  return racine;
};

export default villageLunaire;
