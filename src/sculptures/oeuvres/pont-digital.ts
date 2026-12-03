/** Remarcher par la pensée : un homme doré marche, relié du cerveau à la moelle épinière par un pont de lumière que parcourent les signaux. */
import { BoxGeometry, CylinderGeometry, Group, IcosahedronGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, metal, segments, tige } from '../outils';

const HANCHE = 0.79;
const CUISSE = 0.34;
const JAMBE = 0.33;

const pontDigital: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  const or = metal(PALETTE.reussite, { metalness: 0.45 });
  const implant = lueur(PALETTE.souvenir, 1.2);
  const signal = lueur(PALETTE.texte, 1.6);
  const tour = segments(c, 8, 5);

  maillage(new CylinderGeometry(0.46, 0.5, 0.07, segments(c, 20, 8)), socle, racine, 0, 0.035, 0);

  // Le marcheur, de profil, avançant vers +x.
  const homme = new Group();
  racine.add(homme);
  maillage(new BoxGeometry(0.17, 0.4, 0.24), or, homme, 0, HANCHE + 0.21, 0);
  maillage(new BoxGeometry(0.15, 0.1, 0.22), or, homme, 0, HANCHE + 0.02, 0);
  maillage(new CylinderGeometry(0.04, 0.04, 0.06, tour), or, homme, 0.01, HANCHE + 0.44, 0);
  maillage(new IcosahedronGeometry(0.1, 1), or, homme, 0.02, HANCHE + 0.55, 0);

  const membre = (x: number, y: number, z: number, haut: number, bas: number, rayon: number, pied: boolean) => {
    const pivot = new Group();
    pivot.position.set(x, y, z);
    homme.add(pivot);
    maillage(new CylinderGeometry(rayon, rayon * 0.85, haut, tour), or, pivot, 0, -haut / 2, 0);
    const genou = new Group();
    genou.position.y = -haut;
    pivot.add(genou);
    maillage(new CylinderGeometry(rayon * 0.85, rayon * 0.7, bas, tour), or, genou, 0, -bas / 2, 0);
    if (pied) maillage(new BoxGeometry(0.13, 0.04, 0.07), or, genou, 0.035, -bas - 0.02, 0);
    return { pivot, genou };
  };
  const jambes = [-0.065, 0.065].map((z) => membre(0, HANCHE, z, CUISSE, JAMBE, 0.045, true));
  const bras = [-0.15, 0.15].map((z) => membre(0, HANCHE + 0.38, z, 0.24, 0.22, 0.03, false));

  // Le pont digital : implant crânien, implant lombaire et le fil qui les relie.
  const tete = new Vector3(-0.02, HANCHE + 0.66, 0);
  const lombes = new Vector3(-0.1, HANCHE + 0.06, 0);
  maillage(new CylinderGeometry(0.05, 0.05, 0.02, tour), implant, homme, tete.x, tete.y - 0.01, 0).rotation.z = 0.3;
  maillage(new BoxGeometry(0.03, 0.1, 0.06), implant, homme, lombes.x, lombes.y, 0);
  const coude = new Vector3(-0.13, HANCHE + 0.45, 0);
  tige(tete, coude, 0.008, implant, homme, 4);
  tige(coude, lombes, 0.008, implant, homme, 4);
  const impulsions = [0, 1, 2].map(() => maillage(new IcosahedronGeometry(0.022, 0), signal, homme));

  const phase = c.aleatoire() * Math.PI * 2;
  animer(racine, (s) => {
    const p = phase + s * 2.4;
    jambes.forEach(({ pivot, genou }, i) => {
      const q = p + i * Math.PI;
      pivot.rotation.z = Math.sin(q) * 0.4;
      genou.rotation.z = -Math.max(0, Math.sin(q - 1.2)) * 0.7;
    });
    bras.forEach(({ pivot, genou }, i) => {
      pivot.rotation.z = -Math.sin(p + i * Math.PI) * 0.35;
      genou.rotation.z = 0.35;
    });
    homme.position.y = Math.abs(Math.cos(p)) * 0.015;
    impulsions.forEach((m, i) => {
      const k = (s * 0.9 + i / 3) % 1;
      const de = k < 0.5 ? tete : coude;
      const vers = k < 0.5 ? coude : lombes;
      m.position.lerpVectors(de, vers, (k % 0.5) * 2);
    });
  });
  return racine;
};

export default pontDigital;
