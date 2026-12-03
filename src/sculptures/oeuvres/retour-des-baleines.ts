/** Le retour des baleines : une baleine et son petit nagent au-dessus d'une mer calme, la mère souffle son jet. */
import { BoxGeometry, CylinderGeometry, Group, IcosahedronGeometry, LatheGeometry, TorusGeometry, Vector2, type Material } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, segments } from '../outils';

/** Profil du corps, de la queue (bas) à la tête (haut). */
const PROFIL = [
  [0, -0.44],
  [0.025, -0.42],
  [0.06, -0.3],
  [0.12, -0.15],
  [0.15, 0],
  [0.16, 0.15],
  [0.14, 0.28],
  [0.1, 0.36],
  [0.04, 0.41],
  [0, 0.42],
].map(([r, y]) => new Vector2(r, y));

function baleine(corps: Material, oeil: Material, n: number): { groupe: Group; queue: Group } {
  const groupe = new Group();
  const coque = maillage(new LatheGeometry(PROFIL, n), corps, groupe);
  coque.rotation.z = -Math.PI / 2;
  coque.scale.set(1, 1, 0.85);
  const queue = new Group();
  queue.position.x = -0.42;
  groupe.add(queue);
  for (const s of [-1, 1]) {
    maillage(new BoxGeometry(0.11, 0.014, 0.16), corps, queue, -0.04, 0, s * 0.08).rotation.y = s * 0.5;
    const nageoire = maillage(new BoxGeometry(0.14, 0.012, 0.05), corps, groupe, 0.1, -0.08, s * 0.15);
    nageoire.rotation.set(s * 0.5, s * 0.5, -0.3);
    maillage(new IcosahedronGeometry(0.018, 0), oeil, groupe, 0.3, 0.01, s * 0.1);
  }
  return { groupe, queue };
}

const retourDesBaleines: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  const peau = matiere(PALETTE.souvenir, { roughness: 0.45 });
  const mer = lueur(PALETTE.souvenir, 0.6, { transparent: true, opacity: 0.55 });
  const ecume = matiere(PALETTE.texte, { roughness: 0.4 });

  maillage(new CylinderGeometry(0.46, 0.5, 0.07, segments(c, 20, 8)), socle, racine, 0, 0.035, 0);
  maillage(new CylinderGeometry(0.44, 0.44, 0.05, segments(c, 20, 8)), mer, racine, 0, 0.095, 0);
  const vagues = [0.2, 0.38].map((r) => {
    const v = maillage(new TorusGeometry(r, 0.012, 3, segments(c, 32, 12)), ecume, racine, 0, 0.125, 0);
    v.rotation.x = Math.PI / 2;
    return v;
  });

  const n = segments(c, 12, 6);
  const mere = baleine(peau, ecume, n);
  mere.groupe.position.set(0.02, 0.95, -0.1);
  racine.add(mere.groupe);
  const petit = baleine(peau, ecume, n);
  petit.groupe.scale.setScalar(0.5);
  petit.groupe.position.set(-0.1, 0.55, 0.26);
  racine.add(petit.groupe);

  // Le jet de la mère : des gouttes qui montent et s'ouvrent.
  const gouttes = [0, 1, 2, 3].map(() => maillage(new IcosahedronGeometry(0.035, 0), ecume, mere.groupe));

  animer(racine, (s) => {
    mere.groupe.position.y = 0.95 + Math.sin(s * 0.8) * 0.06;
    mere.groupe.rotation.z = Math.cos(s * 0.8) * 0.15;
    mere.queue.rotation.z = Math.sin(s * 2) * 0.35;
    petit.groupe.position.y = 0.55 + Math.sin(s * 0.8 + 1) * 0.05;
    petit.groupe.rotation.z = Math.cos(s * 0.8 + 1) * 0.15;
    petit.queue.rotation.z = Math.sin(s * 2.6) * 0.4;
    gouttes.forEach((g, i) => {
      const k = (s * 0.7 + i / 4) % 1;
      g.position.set(0.18 + (i % 2 ? 1 : -1) * k * 0.08, 0.16 + k * 0.3, (i < 2 ? 1 : -1) * k * 0.05);
      g.scale.setScalar(Math.sin(k * Math.PI) * 1.1 + 0.1);
    });
    vagues.forEach((v, i) => v.scale.setScalar(1 + Math.sin(s * 1.2 + i * 2) * 0.05));
  });
  return racine;
};

export default retourDesBaleines;
