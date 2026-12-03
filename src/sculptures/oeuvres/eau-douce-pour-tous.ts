/** L'eau douce pour tous : un dessalinisateur solaire de la taille d'un frigo, son robinet qui remplit un bassin, et une goutte qui flotte au-dessus. */
import { BoxGeometry, CircleGeometry, CylinderGeometry, Group, IcosahedronGeometry, LatheGeometry, TorusGeometry, Vector2 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, segments } from '../outils';

const eauDoucePourTous: FabriqueSculpture = (c) => {
  const racine = new Group();
  const structure = metal(PALETTE.texte, { metalness: 0.35, roughness: 0.35 });
  const panneau = matiere(PALETTE.socle, { emissive: PALETTE.souvenir, emissiveIntensity: 0.15, metalness: 0.6, roughness: 0.25 });
  const eau = matiere(PALETTE.souvenir, { transparent: true, opacity: 0.85, emissive: PALETTE.souvenir, emissiveIntensity: 0.35, roughness: 0.05 });
  const trait = lueur(PALETTE.souvenir, 1.4);

  // Rivage : un socle et une vague.
  maillage(new CylinderGeometry(0.46, 0.52, 0.06, segments(c, 20, 8)), panneau, racine, 0, 0.03, 0);
  const vague = maillage(new TorusGeometry(0.47, 0.025, 3, segments(c, 40, 14)), trait, racine, 0, 0.07, 0);
  vague.rotation.x = Math.PI / 2;

  // Le dessalinisateur : un frigo blanc avec une jauge lumineuse.
  const machine = new Group();
  machine.position.set(-0.08, 0.06, -0.08);
  racine.add(machine);
  maillage(new BoxGeometry(0.4, 0.72, 0.34), structure, machine, 0, 0.36, 0);
  maillage(new BoxGeometry(0.02, 0.36, 0.01), trait, machine, 0.14, 0.42, 0.175);
  maillage(new BoxGeometry(0.4, 0.008, 0.01), panneau, machine, 0, 0.5, 0.175);
  const toit = new Group();
  toit.position.set(0, 0.76, 0);
  toit.rotation.x = 0.35;
  machine.add(toit);
  maillage(new BoxGeometry(0.58, 0.03, 0.48), panneau, toit);
  for (let k = 1; k < 4; k++) maillage(new BoxGeometry(0.58, 0.035, 0.01), trait, toit, 0, 0, -0.24 + k * 0.12);

  // Robinet et bassin.
  maillage(new BoxGeometry(0.05, 0.05, 0.14), structure, machine, -0.08, 0.38, 0.22);
  maillage(new BoxGeometry(0.05, 0.08, 0.05), structure, machine, -0.08, 0.34, 0.28);
  maillage(new CylinderGeometry(0.15, 0.12, 0.12, segments(c, 14, 6), 1, true), structure, racine, -0.16, 0.12, 0.25);
  const surface = maillage(new CircleGeometry(0.14, segments(c, 14, 6)), eau, racine, -0.16, 0.16, 0.25);
  surface.rotation.x = -Math.PI / 2;
  const filet = maillage(new IcosahedronGeometry(0.025, 0), trait, racine);

  // Grande goutte qui flotte.
  const R = 0.17;
  const profil: Vector2[] = [];
  for (let i = 0; i <= 6; i++) {
    const a = -Math.PI / 2 + (i / 6) * (Math.PI / 2);
    profil.push(new Vector2(Math.cos(a) * R, Math.sin(a) * R));
  }
  for (let k = 1; k <= 5; k++) {
    const t = k / 5;
    profil.push(new Vector2(R * Math.pow(1 - t, 1.4), t * R * 1.8));
  }
  const goutte = maillage(new LatheGeometry(profil, segments(c, 16, 8)), eau, racine, 0.08, 1.25, 0);

  animer(racine, (s) => {
    goutte.position.y = 1.25 + Math.sin(s * 1.5) * 0.05;
    goutte.rotation.y = s * 0.5;
    const k = (s * 0.9) % 1;
    filet.position.set(-0.16, 0.36 - k * 0.2, 0.2);
    vague.scale.setScalar(0.96 + Math.sin(s * 2) * 0.03);
  });
  return racine;
};

export default eauDoucePourTous;
