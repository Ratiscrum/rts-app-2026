/** La dernière centrale à charbon : l'usine éteinte et sa haute cheminée sans fumée, couronnée d'un belvédère et gagnée par le lierre. */
import { BoxGeometry, ConeGeometry, CylinderGeometry, Group, IcosahedronGeometry, TetrahedronGeometry, TorusGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, segments, tige } from '../outils';

const dernierCharbon: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  const brique = matiere(PALETTE.texte, { roughness: 0.55 });
  const bande = lueur(PALETTE.souvenir, 0.9);
  const lierre = matiere('#9be38f', { roughness: 0.5 });

  maillage(new CylinderGeometry(0.44, 0.5, 0.07, segments(c, 18, 8)), socle, racine, 0, 0.035, 0);

  // L'usine éteinte, toit en dents de scie.
  const usine = new Group();
  usine.position.set(0.24, 0.07, 0.08);
  racine.add(usine);
  maillage(new BoxGeometry(0.42, 0.26, 0.36), socle, usine, 0, 0.13, 0);
  for (let i = 0; i < 3; i++) {
    const dent = maillage(new CylinderGeometry(0.08, 0.08, 0.36, 3), brique, usine, -0.14 + i * 0.14, 0.3, 0);
    dent.rotation.x = Math.PI / 2;
    dent.scale.set(0.9, 1, 1);
  }
  for (let i = 0; i < 3; i++) maillage(new BoxGeometry(0.07, 0.08, 0.01), brique, usine, -0.13 + i * 0.13, 0.12, 0.181);

  // La cheminée : un fût effilé cerclé de bandes lumineuses.
  const X = -0.16;
  const Z = -0.08;
  const f = segments(c, 12, 6);
  maillage(new CylinderGeometry(0.1, 0.17, 1.12, f), brique, racine, X, 0.63, Z);
  for (const y of [0.85, 1.05]) maillage(new CylinderGeometry(0.115, 0.12, 0.05, f), bande, racine, X, y, Z);

  // Le belvédère au sommet : plateforme, garde-corps et deux visiteurs.
  const H = 1.2;
  maillage(new CylinderGeometry(0.2, 0.12, 0.04, f), brique, racine, X, H, Z);
  maillage(new TorusGeometry(0.19, 0.008, 3, segments(c, 24, 10)), bande, racine, X, H + 0.12, Z).rotation.x = Math.PI / 2;
  const poteaux = segments(c, 8, 5);
  for (let i = 0; i < poteaux; i++) {
    const a = (i / poteaux) * Math.PI * 2;
    const p = new Vector3(X + Math.cos(a) * 0.19, H, Z + Math.sin(a) * 0.19);
    tige(p, p.clone().setY(H + 0.12), 0.006, socle, racine, 4);
  }
  for (const [dx, dz] of [
    [-0.06, 0.05],
    [0.07, 0.02],
  ]) {
    maillage(new ConeGeometry(0.03, 0.09, 5), bande, racine, X + dx!, H + 0.065, Z + dz!);
    maillage(new IcosahedronGeometry(0.022, 0), bande, racine, X + dx!, H + 0.13, Z + dz!);
  }

  // Le lierre qui grimpe en spirale le long du fût.
  const feuille = new TetrahedronGeometry(0.035, 0);
  const feuilles = c.leger ? 14 : 26;
  for (let i = 0; i < feuilles; i++) {
    const t = i / feuilles;
    const y = 0.1 + t * 0.95;
    const r = 0.17 - (y - 0.07) * 0.063 + 0.01;
    const a = t * Math.PI * 5 + c.aleatoire() * 0.6;
    const m = maillage(feuille, lierre, racine, X + Math.cos(a) * r, y, Z + Math.sin(a) * r);
    m.rotation.set(c.aleatoire() * 3, c.aleatoire() * 3, 0);
  }
  for (let i = 0; i < 4; i++) maillage(feuille, lierre, usine, -0.16 + i * 0.1, 0.37, 0.12 - c.aleatoire() * 0.2);

  // Des oiseaux tournent autour du belvédère, là où montait la fumée.
  const oiseaux = [0, 1].map(() => {
    const o = new Group();
    racine.add(o);
    const corps = maillage(new ConeGeometry(0.025, 0.1, 3), brique, o);
    corps.rotation.x = Math.PI / 2;
    maillage(new BoxGeometry(0.14, 0.006, 0.03), brique, o);
    return o;
  });

  animer(racine, (s) => {
    oiseaux.forEach((o, i) => {
      const a = s * 0.6 + i * Math.PI;
      o.position.set(X + Math.cos(a) * 0.3, 1.42 + i * 0.06 + Math.sin(s * 1.3 + i) * 0.03, Z + Math.sin(a) * 0.3);
      o.rotation.y = -a;
      o.rotation.z = Math.sin(s * 6 + i) * 0.4;
    });
  });
  return racine;
};

export default dernierCharbon;
