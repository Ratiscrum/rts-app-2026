/** La première centrale à fusion : un tokamak ouvert, ses aimants cerclant un anneau de plasma autour d'un petit soleil. */
import { BoxGeometry, CylinderGeometry, DoubleSide, Group, IcosahedronGeometry, LatheGeometry, TorusGeometry, Vector2, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, metal, segments, tige } from '../outils';

const fusionPilote: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  const coque = metal(PALETTE.texte, { metalness: 0.6, roughness: 0.3, side: DoubleSide });
  const aimant = metal('#ff8a5c', { metalness: 0.6, roughness: 0.35 });
  const plasma = lueur(PALETTE.souvenir, 1.6);

  maillage(new CylinderGeometry(0.46, 0.52, 0.07, segments(c, 20, 8)), socle, racine, 0, 0.035, 0);
  for (const s of [-1, 1]) {
    maillage(new BoxGeometry(0.1, 0.36, 0.1), socle, racine, s * 0.38, 0.25, 0);
    maillage(new BoxGeometry(0.1, 0.36, 0.1), socle, racine, 0, 0.25, s * 0.38);
  }

  // Le tokamak : une coque torique ouverte sur un quart, face au visiteur.
  const Y = 0.62;
  const R = 0.38;
  const tore = new Group();
  tore.position.y = Y;
  tore.rotation.set(0.35, -Math.PI / 4, 0);
  racine.add(tore);
  // Coupe : seule la moitié basse de la coque entoure le plasma, le dessus reste ouvert.
  const profil: Vector2[] = [];
  const pas = c.leger ? 4 : 8;
  for (let k = 0; k <= pas; k++) {
    const t = Math.PI + (k / pas) * Math.PI;
    profil.push(new Vector2(R + Math.cos(t) * 0.15, 0.02 + Math.sin(t) * 0.15));
  }
  maillage(new LatheGeometry(profil, segments(c, 32, 12), Math.PI / 2, Math.PI * 1.5), coque, tore);
  const bobines = c.leger ? 6 : 9;
  for (let k = 0; k < bobines; k++) {
    const a = ((k + 0.5) / bobines) * Math.PI * 1.5;
    const b = maillage(new TorusGeometry(0.17, 0.028, 4, segments(c, 14, 8)), aimant, tore, Math.cos(a) * R, 0, -Math.sin(a) * R);
    b.rotation.y = a;
  }
  const anneau = maillage(new TorusGeometry(R, 0.065, segments(c, 8, 4), segments(c, 48, 16)), plasma, tore);
  anneau.rotation.x = -Math.PI / 2;

  // Le petit soleil au cœur.
  const coeur = maillage(new IcosahedronGeometry(0.12, 1), plasma, tore);
  tige(new Vector3(0, 0.07, 0), new Vector3(0, Y - 0.1, 0), 0.03, socle, racine);
  const etincelles = [0, 1, 2].map(() => maillage(new IcosahedronGeometry(0.025, 0), plasma, tore));

  animer(racine, (s) => {
    coeur.scale.setScalar(1 + Math.sin(s * 4) * 0.15);
    coeur.rotation.y = s;
    plasma.emissiveIntensity = 1.4 + Math.sin(s * 3) * 0.4;
    etincelles.forEach((e, i) => {
      const a = s * 1.5 + (i * Math.PI * 2) / 3;
      e.position.set(Math.cos(a) * R, Math.sin(a * 3) * 0.03, -Math.sin(a) * R);
    });
  });
  return racine;
};

export default fusionPilote;
