/**
 * Démo du plan : une partie simulée vue de dessus, en SVG, et une planche de graines voisines
 * pour juger la variété des plans d'un coup d'œil. Le curseur rejoue l'historique jusqu'au n-ième souvenir.
 */
import { TAILLE_CELLULE } from '../src/contracts';
import type { EtatPartie, JeuDeDonnees, Partie, Salle } from '../src/contracts';
import { reprendrePartie } from '../src/core';
import { jeuSynthetique } from '../src/core/jeu-synthetique';
import { simulerPartie } from '../src/core/simulation';
import { DONNEES } from '../src/data';
import { valider } from '../src/data/validation';
import { PALETTE } from '../src/palette';
import { milieuPorte } from '../src/plan';

const NS = 'http://www.w3.org/2000/svg';
const T = TAILLE_CELLULE;
const JEUX: Record<string, JeuDeDonnees> = { reel: DONNEES, synthetique: jeuSynthetique(1) };

const $ = <E extends Element>(id: string): E => document.getElementById(id) as unknown as E;
const champGraine = $<HTMLInputElement>('graine');
const choixDonnees = $<HTMLSelectElement>('donnees');
const curseur = $<HTMLInputElement>('souvenirs');
const valeur = $<HTMLOutputElement>('valeur');
const resume = $<HTMLParagraphElement>('resume');
const principal = $<SVGSVGElement>('principal');
const planche = $<HTMLDivElement>('planche');

function element<K extends keyof SVGElementTagNameMap>(nom: K, attributs: Record<string, string | number>, parent: Element): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, nom);
  for (const [k, v] of Object.entries(attributs)) e.setAttribute(k, String(v));
  parent.appendChild(e);
  return e;
}

/** Historique complet d'une partie simulée jusqu'au dernier souvenir, mis en cache par jeu et graine. */
const historiques = new Map<string, EtatPartie>();
function historique(jeu: string, graine: number): EtatPartie {
  const cle = `${jeu}:${graine}`;
  let etat = historiques.get(cle);
  if (!etat) {
    etat = simulerPartie(JEUX[jeu] as JeuDeDonnees, graine).partie.etat();
    historiques.set(cle, etat);
  }
  return etat;
}

/** La partie rejouée jusqu'au n-ième souvenir retrouvé. */
function partieAu(jeu: string, graine: number, n: number): Partie {
  const complet = historique(jeu, graine);
  return reprendrePartie(JEUX[jeu] as JeuDeDonnees, { ...complet, retrouves: complet.retrouves.slice(0, n), carnet: [], revelations: {}, nom: null });
}

function boite(salles: readonly Salle[]): { x: number; z: number; l: number; p: number } {
  const xs = salles.flatMap((s) => s.cellules.map((c) => c.x));
  const zs = salles.flatMap((s) => s.cellules.map((c) => c.z));
  const x0 = Math.min(...xs) * T;
  const z0 = Math.min(...zs) * T;
  return { x: x0, z: z0, l: (Math.max(...xs) + 1) * T - x0, p: (Math.max(...zs) + 1) * T - z0 };
}

function dessiner(svg: SVGSVGElement, partie: Partie, detaille: boolean): void {
  svg.replaceChildren();
  const { salles } = partie.plan();
  const b = boite(salles);
  const marge = 3;
  svg.setAttribute('viewBox', `${b.x - marge} ${b.z - marge} ${b.l + 2 * marge} ${b.p + 2 * marge}`);
  const retrouves = new Set(partie.etat().retrouves.map((r) => r.souvenir));

  for (const s of salles) {
    const g = element('g', {}, svg);
    const sb = boite([s]);
    const contour = { fill: s.id === 'hall' ? '#24305c' : PALETTE.pierre, stroke: '#3a4680', 'stroke-width': 0.25 };
    if (s.forme === 'rotonde') element('circle', { cx: sb.x + sb.l / 2, cy: sb.z + sb.p / 2, r: Math.min(sb.l, sb.p) / 2, ...contour }, g);
    else element('rect', { x: sb.x, y: sb.z, width: sb.l, height: sb.p, ...contour }, g);
    if (detaille) {
      for (const c of s.cellules) {
        element('rect', { x: c.x * T, y: c.z * T, width: T, height: T, fill: 'none', stroke: '#ffffff10', 'stroke-width': 0.08 }, g);
      }
      const titre = element('text', { x: sb.x + sb.l / 2, y: sb.z + sb.p / 2 + 0.4, 'text-anchor': 'middle', 'font-size': 1.1, fill: PALETTE.texteDoux }, g);
      titre.textContent = s.id;
      const info = element('title', {}, g);
      info.textContent = `${s.id} · ${s.type} · ${s.nom}`;
    }
  }

  // Portes : un trait de 2 m dans le mur (chaque porte est vue des deux côtés, au même endroit).
  for (const s of salles) {
    for (const o of s.ouvertures) {
      const [mx, mz] = milieuPorte(o.cellule, o.direction);
      const horizontal = o.direction === 'n' || o.direction === 's';
      element('line', { x1: horizontal ? mx - 1 : mx, y1: horizontal ? mz : mz - 1, x2: horizontal ? mx + 1 : mx, y2: horizontal ? mz : mz + 1, stroke: PALETTE.indice, 'stroke-width': 0.6, 'stroke-linecap': 'round' }, svg);
    }
  }

  for (const s of salles) {
    if (detaille) {
      for (const p of s.pointsDeVue) element('circle', { cx: p.position[0], cy: p.position[2], r: 0.18, fill: PALETTE.texteDoux, opacity: 0.6 }, svg);
    }
    for (const socle of s.socles) {
      const [x, , z] = socle.position;
      const couleur = socle.role === 'reussite' ? PALETTE.reussite : retrouves.has(socle.oeuvre) ? PALETTE.souvenir : PALETTE.fantome;
      const g = element('g', {}, svg);
      element('line', { x1: x, y1: z, x2: x + Math.sin(socle.orientation) * 1.2, y2: z + Math.cos(socle.orientation) * 1.2, stroke: couleur, 'stroke-width': 0.2 }, g);
      element('circle', { cx: x, cy: z, r: 0.6, fill: couleur, 'fill-opacity': socle.role === 'fantome' && !retrouves.has(socle.oeuvre) ? 0.35 : 1, stroke: couleur, 'stroke-width': 0.15 }, g);
      if (detaille) element('title', {}, g).textContent = `${socle.id} · ${partie.oeuvre(socle.oeuvre).titre}`;
    }
  }
}

function lire(): { jeu: string; graine: number; n: number } {
  const jeu = choixDonnees.value in JEUX ? choixDonnees.value : 'reel';
  const graine = Math.max(0, Math.min(0xffffffff, Math.floor(Number(champGraine.value) || 0)));
  return { jeu, graine, n: Number(curseur.value) };
}

function majAdresse({ jeu, graine, n }: { jeu: string; graine: number; n: number }): void {
  const adresse = new URL(location.href);
  adresse.searchParams.set('graine', String(graine));
  adresse.searchParams.set('souvenirs', String(n));
  adresse.searchParams.set('donnees', jeu);
  history.replaceState(null, '', adresse);
}

function afficher(): void {
  const { jeu, graine } = lire();
  const total = historique(jeu, graine).retrouves.length;
  curseur.max = String(total);
  const n = Math.min(Number(curseur.value), total);
  curseur.value = String(n);
  valeur.textContent = `${n} / ${total}`;

  const partie = partieAu(jeu, graine, n);
  dessiner(principal, partie, true);
  const salles = partie.plan().salles;
  const types = new Map<string, number>();
  for (const s of salles) types.set(s.type, (types.get(s.type) ?? 0) + 1);
  const fantomes = salles.flatMap((s) => s.socles).filter((so) => partie.etatVisuel(so.oeuvre) === 'fantome').length;
  const b = boite(salles);
  const erreurs = valider(JEUX[jeu] as JeuDeDonnees).erreurs.length;
  resume.textContent =
    `${salles.length} salles (${[...types].map(([t, k]) => `${t} ${k}`).join(', ')}) · ${fantomes} fantôme(s) présent(s) · emprise ${b.l} × ${b.p} m` +
    (erreurs ? ` · ⚠ jeu de données : ${erreurs} erreur(s)` : '');

  planche.replaceChildren();
  for (let k = 1; k <= 8; k++) {
    const g = (graine + k) >>> 0;
    const bouton = document.createElement('button');
    bouton.type = 'button';
    const svg = document.createElementNS(NS, 'svg');
    const p = partieAu(jeu, g, Math.min(n, historique(jeu, g).retrouves.length));
    dessiner(svg, p, false);
    const legende = document.createElement('small');
    legende.textContent = `graine ${g} · ${p.plan().salles.length} salles`;
    bouton.append(svg, legende);
    bouton.setAttribute('aria-label', `Voir la graine ${g}`);
    bouton.addEventListener('click', () => {
      champGraine.value = String(g);
      afficher();
    });
    planche.appendChild(bouton);
  }
  majAdresse({ jeu, graine, n });
}

const parametres = new URLSearchParams(location.search);
champGraine.value = parametres.get('graine') ?? '42';
choixDonnees.value = parametres.get('donnees') === 'synthetique' ? 'synthetique' : 'reel';
curseur.max = '100';
curseur.value = parametres.get('souvenirs') ?? '12';

champGraine.addEventListener('change', afficher);
choixDonnees.addEventListener('change', afficher);
curseur.addEventListener('input', afficher);
$<HTMLButtonElement>('hasard').addEventListener('click', () => {
  const tampon = new Uint32Array(1);
  crypto.getRandomValues(tampon);
  champGraine.value = String(tampon[0] ?? 0);
  afficher();
});
$<HTMLFormElement>('reglages').addEventListener('submit', (e) => e.preventDefault());
afficher();
