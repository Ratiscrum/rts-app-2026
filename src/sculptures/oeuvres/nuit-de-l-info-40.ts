/** La 40ᵉ Nuit de l'Info : un ordinateur portable tape du code sous la lune, et ce code rebâtit un petit musée au-dessus de l'écran. */
import { BoxGeometry, CylinderGeometry, Group, OctahedronGeometry, TorusGeometry, Vector3, type Mesh } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, metal, segments, tige } from '../outils';

const nuitDeLInfo40: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  const clair = metal(PALETTE.texte, { metalness: 0.4, roughness: 0.35 });
  const code = lueur(PALETTE.souvenir, 1.2);
  const or = lueur(PALETTE.reussite, 1);

  maillage(new CylinderGeometry(0.46, 0.52, 0.07, segments(c, 20, 8)), socle, racine, 0, 0.035, 0);

  // L'ordinateur : clavier, puis écran ouvert sur une charnière.
  const portable = new Group();
  portable.position.set(0, 0.07, 0.08);
  racine.add(portable);
  maillage(new BoxGeometry(0.72, 0.035, 0.44), clair, portable, 0, 0.0175, 0);
  maillage(new BoxGeometry(0.62, 0.006, 0.22), socle, portable, 0, 0.037, -0.04);
  maillage(new BoxGeometry(0.18, 0.006, 0.1), socle, portable, 0, 0.037, 0.15);
  const ecran = new Group();
  ecran.position.set(0, 0.035, -0.22);
  ecran.rotation.x = -0.25;
  portable.add(ecran);
  maillage(new BoxGeometry(0.72, 0.46, 0.025), clair, ecran, 0, 0.23, 0);
  maillage(new BoxGeometry(0.64, 0.38, 0.004), socle, ecran, 0, 0.24, 0.0145);

  // Lignes de code qui s'écrivent une à une.
  const lignes = c.leger ? 6 : 9;
  const gauche = -0.28;
  const codes = Array.from({ length: lignes }, (_, i) => {
    const indent = Math.floor(c.aleatoire() * 3) * 0.04;
    const largeur = 0.12 + c.aleatoire() * 0.3;
    const m = maillage(new BoxGeometry(1, 0.018, 0.004), code, ecran, 0, 0.4 - i * 0.036, 0.018);
    return { m, debut: gauche + indent, largeur };
  });

  // Le musée qui se reconstruit au-dessus de l'écran.
  const musee = new Group();
  musee.position.set(0, 0.95, -0.08);
  racine.add(musee);
  maillage(new BoxGeometry(0.5, 0.04, 0.22), clair, musee, 0, 0, 0);
  const colonnes: Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    colonnes.push(maillage(new CylinderGeometry(0.022, 0.022, 0.2, segments(c, 8, 5)), clair, musee, -0.2 + i * 0.1, 0.12, 0.05));
  }
  const toit = new Group();
  toit.position.y = 0.22;
  musee.add(toit);
  maillage(new BoxGeometry(0.5, 0.035, 0.22), clair, toit, 0, 0.0175, 0);
  const fronton = maillage(new CylinderGeometry(0.15, 0.15, 0.2, 3), code, toit, 0, 0.035 + 0.075, 0);
  fronton.rotation.x = -Math.PI / 2;
  fronton.scale.set(1.75, 1, 1);
  for (const x of [-0.18, 0, 0.18]) tige(new Vector3(x * 0.6, 0.62, -0.26), new Vector3(x, 0.93, -0.08), 0.005, code, racine, 4);

  // La lune et les étoiles de la nuit.
  const lune = maillage(new TorusGeometry(0.08, 0.035, 4, segments(c, 14, 8), Math.PI * 1.2), or, racine, 0.4, 1.44, -0.15);
  lune.rotation.z = 2.2;
  const etoiles = Array.from({ length: 5 }, (_, i) => {
    const x = -0.5 + i * 0.2 + (c.aleatoire() - 0.5) * 0.08;
    return maillage(new OctahedronGeometry(0.025, 0), or, racine, x, 1.35 + c.aleatoire() * 0.18, -0.2);
  });

  animer(racine, (s) => {
    const t = (s * 1.2) % (lignes + 3);
    for (let i = 0; i < codes.length; i++) {
      const { m, debut, largeur } = codes[i]!;
      const k = Math.min(1, Math.max(0.001, t - i));
      m.scale.x = largeur * k;
      m.position.x = debut + (largeur * k) / 2;
    }
    const pose = Math.min(1, t / lignes);
    toit.position.y = 0.22 + (1 - pose) * 0.12;
    colonnes.forEach((col, i) => (col.scale.y = Math.min(1, Math.max(0.05, pose * 1.6 - i * 0.12))));
    musee.position.y = 0.95 + Math.sin(s * 1.1) * 0.02;
    etoiles.forEach((e, i) => e.scale.setScalar(0.7 + Math.abs(Math.sin(s * 2 + i * 1.7)) * 0.6));
  });
  return racine;
};

export default nuitDeLInfo40;
