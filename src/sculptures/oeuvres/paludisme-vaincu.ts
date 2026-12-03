/** Le paludisme vaincu : un panneau d'interdiction barre le moustique, au-dessus des palmiers du Sahel. */
import { BoxGeometry, CircleGeometry, ConeGeometry, CylinderGeometry, DoubleSide, Group, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, segments, tige } from '../outils';

const HAUT = new Vector3(0, 1, 0);

const paludismeVaincu: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  const blanc = matiere(PALETTE.texte, { roughness: 0.4, side: DoubleSide });
  const interdit = lueur('#ff8a5c', 1);
  const palme = matiere('#9be38f', { roughness: 0.5 });

  maillage(new CylinderGeometry(0.42, 0.48, 0.07, segments(c, 16, 6)), socle, racine, 0, 0.035, 0);
  tige(new Vector3(0, 0.07, -0.04), new Vector3(0, 0.6, -0.04), 0.03, socle, racine);

  // Le panneau : disque blanc, anneau et barre lumineux.
  const panneau = new Group();
  panneau.position.set(0, 0.98, -0.04);
  racine.add(panneau);
  const n = segments(c, 28, 12);
  maillage(new CircleGeometry(0.34, n), blanc, panneau, 0, 0, -0.03);
  maillage(new TorusGeometry(0.35, 0.045, 4, n), interdit, panneau);
  maillage(new BoxGeometry(0.68, 0.06, 0.03), interdit, panneau, 0, 0, 0.05).rotation.z = -Math.PI / 4;

  // Le moustique, de profil, tête à droite.
  const moustique = new Group();
  panneau.add(moustique);
  const f = segments(c, 8, 5);
  maillage(new SphereGeometry(0.065, f, 5), socle, moustique, 0.03, 0.02, 0);
  maillage(new SphereGeometry(0.042, f, 5), socle, moustique, 0.12, 0, 0);
  const abdomen = maillage(new SphereGeometry(0.06, f, 5), socle, moustique, -0.14, 0.06, 0);
  abdomen.scale.set(2.4, 0.7, 0.7);
  abdomen.rotation.z = -0.3;
  tige(new Vector3(0.15, -0.01, 0), new Vector3(0.29, -0.09, 0), 0.006, socle, moustique, 4);
  for (const dx of [-0.12, -0.05, 0.03, 0.1]) {
    const pied = new Vector3(0.02 + dx * 1.6, -0.27, 0);
    const genou = new Vector3(0.02 + dx, -0.08, 0);
    tige(new Vector3(0.02, -0.02, 0), genou, 0.006, socle, moustique, 4);
    tige(genou, pied, 0.005, socle, moustique, 4);
  }
  const ailes = [0.45, 0.8].map((a) => {
    const pivot = new Group();
    pivot.position.set(0, 0.06, 0.01);
    pivot.rotation.z = a;
    moustique.add(pivot);
    const aile = maillage(new SphereGeometry(0.1, f, 4), socle, pivot, -0.12, 0, 0);
    aile.scale.set(1.3, 0.3, 0.1);
    return pivot;
  });

  // Deux palmiers au pied du panneau.
  const feuille = new ConeGeometry(0.04, 0.22, 3);
  const palmes: Group[] = [];
  for (const [x, z, h] of [
    [-0.38, 0.22, 0.48],
    [0.4, 0.2, 0.36],
  ] as const) {
    const sommet = new Vector3(x * 0.92, h, z);
    tige(new Vector3(x, 0.07, z), sommet, 0.022, socle, racine, 5);
    const touffe = new Group();
    touffe.position.copy(sommet);
    racine.add(touffe);
    const k = segments(c, 6, 4);
    for (let i = 0; i < k; i++) {
      const a = (i / k) * Math.PI * 2 + c.aleatoire() * 0.4;
      const d = new Vector3(Math.cos(a), -0.35, Math.sin(a)).normalize();
      const m = maillage(feuille, palme, touffe);
      m.position.copy(d).multiplyScalar(0.1);
      m.quaternion.setFromUnitVectors(HAUT, d);
      m.scale.set(1, 1, 0.35);
    }
    palmes.push(touffe);
  }

  animer(racine, (s) => {
    ailes.forEach((a, i) => (a.scale.y = 0.6 + Math.abs(Math.sin(s * 20 + i)) * 0.4));
    moustique.position.set(Math.sin(s * 3) * 0.01, Math.sin(s * 5) * 0.01, 0);
    panneau.rotation.y = Math.sin(s * 0.8) * 0.15;
    palmes.forEach((p, i) => (p.rotation.y = Math.sin(s * 0.7 + i) * 0.2));
  });
  return racine;
};

export default paludismeVaincu;
