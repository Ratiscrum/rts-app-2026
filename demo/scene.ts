/**
 * Démo de la scène 3D isolée : PLAN_EXEMPLE, fabrique de sculptures provisoire et un bouton par méthode.
 * Paramètres d'adresse : ?mobile, ?reduit (mouvement réduit), ?etapes=a,b,c&delai=ms pour enchaîner
 * des boutons automatiquement (utile avec `pnpm capture`).
 */
import '@fontsource-variable/fraunces';
import '@fontsource/atkinson-hyperlegible';
import * as THREE from 'three';
import { HAUTEUR_YEUX } from '../src/contracts';
import type { EtatVisuel, Id, Oeuvre, Plan, PointDeVue, Salle, Socle } from '../src/contracts';
import { DONNEES_EXEMPLE, PLAN_EXEMPLE, etatVisuelExemple } from '../src/fixtures/exemple';
import { PALETTE } from '../src/palette';
import { creerScene } from '../src/scene';

const params = new URLSearchParams(location.search);
// ?lent : le temps de la scène passe dix fois moins vite, pour capturer une transition en plein milieu.
if (params.has('lent')) {
  const vrai = performance.now.bind(performance);
  const depart = vrai();
  performance.now = () => depart + (vrai() - depart) / 10;
}
const mobile = params.has('mobile') || matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
const mouvementReduit = params.has('reduit') || matchMedia('(prefers-reduced-motion: reduce)').matches;

// Œuvres en plus pour la troisième salle construite à la main.
const EXTRA: Oeuvre[] = [
  { id: 'vaccin-arn', nature: 'reussite', titre: 'Les vaccins à ARN messager', annee: 2020, emoji: '💉', etiquettes: ['information'], cartel: 'Exemple de démo.', sources: ['https://fr.wikipedia.org/wiki/Vaccin_à_ARN'] },
  { id: 'fusion-maitrisee', nature: 'souvenir', titre: 'La fusion maîtrisée', annee: 2041, emoji: '⚛️', etiquettes: ['energie'], cartel: 'Exemple de démo.', recit: 'Récit de démo.' },
];
const oeuvres = new Map([...DONNEES_EXEMPLE.oeuvres, ...EXTRA].map((o) => [o.id, o]));
const oeuvre = (id: Id): Oeuvre => {
  const o = oeuvres.get(id);
  if (!o) throw new Error(`Œuvre inconnue : ${id}`);
  return o;
};
const etats = new Map<Id, EtatVisuel>();
const etatVisuel = (id: Id): EtatVisuel | null => etats.get(id) ?? etatVisuelExemple(id) ?? (id === 'vaccin-arn' ? 'ombre' : id === 'fusion-maitrisee' ? 'fantome' : null);

/** Sculpture provisoire : une forme simple teintée par nature, qui tourne doucement. */
function sculptureProvisoire(o: Oeuvre): THREE.Object3D {
  const racine = new THREE.Group();
  const teinte = o.nature === 'souvenir' ? PALETTE.souvenir : PALETTE.reussite;
  const corps = new THREE.MeshStandardMaterial({ color: teinte, roughness: 0.35, metalness: 0.55, flatShading: true });
  const accent = new THREE.MeshStandardMaterial({ color: PALETTE.indice, emissive: PALETTE.indice, emissiveIntensity: 0.6, roughness: 0.4 });
  const forme =
    o.nature === 'souvenir'
      ? new THREE.Mesh(new THREE.TorusKnotGeometry(0.34, 0.11, mobile ? 64 : 128, 12), corps)
      : new THREE.Mesh(new THREE.IcosahedronGeometry(0.45, 1), corps);
  forme.position.y = 0.85;
  const anneau = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.025, 8, 64), accent);
  anneau.position.y = 0.85;
  anneau.rotation.x = Math.PI / 2.4;
  const pied = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 0.35, 16), corps);
  pied.position.y = 0.175;
  racine.add(forme, anneau, pied);
  racine.userData.animer = (s: number) => {
    forme.rotation.y = s * 0.5;
    anneau.rotation.z = s * 0.8;
  };
  return racine;
}

const plan: Plan = structuredClone(PLAN_EXEMPLE);
const conteneur = document.querySelector<HTMLDivElement>('#scene')!;
const scene = creerScene(conteneur, { mobile, mouvementReduit, fabriqueSculpture: sculptureProvisoire });

const journal = document.querySelector<HTMLDivElement>('#journal')!;
function noter(texte: string): void {
  const p = document.createElement('p');
  p.textContent = `${new Date().toLocaleTimeString('fr-FR')} · ${texte}`;
  journal.prepend(p);
  while (journal.childElementCount > 40) journal.lastElementChild?.remove();
}
// Mesure du rendu à la demande : images rendues et tours de boucle (ce que l'ancienne boucle aurait rendu) sur 5 s.
const fenetre: { t: number; images: number; tours: number }[] = [];
conteneur.addEventListener('scene-infos', (e) => {
  const { appels, triangles, images, tours, palier } = (e as CustomEvent<{ appels: number; triangles: number; images: number; tours: number; palier: number }>).detail;
  fenetre.push({ t: performance.now(), images, tours });
  while (fenetre.length > 6) fenetre.shift();
  const a = fenetre[0]!;
  const b = fenetre[fenetre.length - 1]!;
  const sur5 = fenetre.length > 1 ? `${b.images - a.images} images / ${b.tours - a.tours} tours en ${((b.t - a.t) / 1000).toFixed(1)} s` : '';
  document.querySelector('#infos')!.textContent = `${mobile ? 'mobile' : `desktop palier ${palier}`} · ${appels} appels · ${(triangles / 1000).toFixed(1)} k tri · ${sur5} · ${deplacement}`;
});
scene.surSelection((id) => noter(`surSelection(${id})`));
scene.surApproche((id) => {
  noter(`surApproche(${id})`);
  etats.set(id, 'trouvee');
  void scene.majOeuvre(id, 'trouvee', true);
});
scene.surChangementDeSalle((salle) => noter(`surChangementDeSalle(${salle})`));
let deplacement = '';
scene.surDeplacement(({ x, z, cap }) => {
  deplacement = `(${x.toFixed(1)}, ${z.toFixed(1)}) cap ${Math.round((cap * 180) / Math.PI)}°`;
});
// Repère de positionEcran : un point rose sur le haut de l'IA générative.
const point = document.createElement('div');
Object.assign(point.style, { position: 'fixed', width: '10px', height: '10px', margin: '-5px 0 0 -5px', borderRadius: '50%', background: '#ff9de2', pointerEvents: 'none' });
document.body.append(point);
setInterval(() => {
  const p = scene.positionEcran('ia-generative');
  point.style.display = p ? 'block' : 'none';
  if (p) Object.assign(point.style, { left: `${p.x}px`, top: `${p.y}px` });
}, 200);
scene.monter(plan, etatVisuel, oeuvre);

function pointDeVueSocle(salle: string, index: number, socle: Socle): PointDeVue {
  const [x, , z] = socle.position;
  return {
    id: `${salle}:socle:${index}`,
    salle,
    position: [x + Math.sin(socle.orientation) * 1.8, HAUTEUR_YEUX, z + Math.cos(socle.orientation) * 1.8],
    regard: [x, 1.1, z],
    socle: socle.id,
  };
}

/** Couloir 1 × 2 au nord du hall, comme le cœur l'emboîterait. */
function salleS2(): Salle {
  const socles: Socle[] = [
    { id: 's2:0', position: [1.6, 0, -6.5], orientation: Math.PI / 2, oeuvre: 'vaccin-arn', role: 'reussite' },
    { id: 's2:1', position: [4.4, 0, -9.5], orientation: -Math.PI / 2, oeuvre: 'fusion-maitrisee', role: 'fantome' },
  ];
  return {
    id: 's2',
    type: 'couloir',
    forme: 'rect',
    nom: 'Salle 2',
    souvenir: 'eau-douce-pour-tous',
    parent: 'hall',
    cellules: [
      { x: 0, z: -1 },
      { x: 0, z: -2 },
    ],
    ouvertures: [{ cellule: { x: 0, z: -1 }, direction: 's', versSalle: 'hall' }],
    socles,
    pointsDeVue: [
      { id: 's2:centre', salle: 's2', position: [3, HAUTEUR_YEUX, -3], regard: [3, HAUTEUR_YEUX, -12] },
      ...socles.map((s, i) => pointDeVueSocle('s2', i, s)),
      { id: 's2:porte:hall', salle: 's2', position: [3, HAUTEUR_YEUX, -1.5], regard: [3, HAUTEUR_YEUX, 3] },
    ],
  };
}

const allerPuis = async (id: Id, f: () => Promise<void> | void) => {
  const pv = scene.pointDeVueDe(id);
  if (pv) await scene.allerA(pv);
  await f();
};

let retenue: Id | null = null;
let feuille = false;
let guide: Id | null = null;
let enValeur: Id | null = null;
// Planche de vignettes, par-dessus la scène.
const planche = document.createElement('div');
Object.assign(planche.style, { position: 'fixed', left: '8px', right: '8px', top: '45%', display: 'none', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: '6px', background: 'rgba(7, 11, 26, 0.85)', padding: '8px', borderRadius: '8px', pointerEvents: 'none', font: '11px system-ui', color: '#a9b3d9' });
document.body.append(planche);
// Simule la feuille du cartel : un panneau opaque sur la moitié basse de l'écran.
const voileFeuille = document.createElement('div');
Object.assign(voileFeuille.style, { position: 'fixed', left: '0', right: '0', bottom: '0', height: '50%', background: 'rgba(27, 35, 66, 0.96)', borderTop: '1px solid #ffc861', display: 'none', pointerEvents: 'none' });
document.body.append(voileFeuille);
const actions: Record<string, [string, () => Promise<void> | void]> = {
  materialiser: [
    'Matérialiser le fantôme de s1',
    () =>
      allerPuis('eau-douce-pour-tous', async () => {
        etats.set('eau-douce-pour-tous', 'trouvee');
        await scene.majOeuvre('eau-douce-pour-tous', 'trouvee', true);
        noter('majOeuvre(eau-douce-pour-tous) terminé');
      }),
  ],
  allumer: [
    'Allumer l’Accord de Paris',
    () =>
      allerPuis('accord-de-paris', async () => {
        etats.set('accord-de-paris', 'trouvee');
        await scene.majOeuvre('accord-de-paris', 'trouvee', true);
        noter('majOeuvre(accord-de-paris) terminé');
      }),
  ],
  centre: ['Revenir au centre (vers le smartphone)', () => scene.revenirAuCentre('smartphone')],
  feuille: [
    'Feuille à 50 %',
    () => {
      feuille = !feuille;
      scene.reserverBas(feuille ? 0.5 : 0);
      voileFeuille.style.display = feuille ? 'block' : 'none';
      noter(`reserverBas(${feuille ? 0.5 : 0})`);
    },
  ],
  reinit: [
    'Remettre les états',
    () => {
      etats.clear();
      for (const id of oeuvres.keys()) {
        const e = etatVisuel(id);
        if (e) void scene.majOeuvre(id, e, false);
      }
    },
  ],
  fil: ['Fil réussi', () => scene.filDeLumiere('smartphone', 'ia-generative', true).then(() => noter('filDeLumiere réussi terminé'))],
  rate: ['Fil raté', () => scene.filDeLumiere('smartphone', 'solaire-bon-marche', false).then(() => noter('filDeLumiere raté terminé'))],
  signaler: [
    'Signaler le fantôme',
    () => {
      const id = etatVisuel('eau-douce-pour-tous') === 'fantome' ? 'eau-douce-pour-tous' : 'traducteur-universel';
      if (etatVisuel(id) !== 'fantome') {
        etats.set(id, 'fantome');
        void scene.majOeuvre(id, 'fantome', false);
      }
      scene.signaler(id);
      noter(`signaler(${id})`);
    },
  ],
  retenir: [
    'Retenir / lâcher le smartphone',
    () => {
      retenue = retenue ? null : 'smartphone';
      scene.definirRetenue(retenue);
      noter(`definirRetenue(${retenue})`);
    },
  ],
  s2: [
    'Ajouter une 3e salle',
    async () => {
      if (plan.salles.some((s) => s.id === 's2')) return;
      const s2 = salleS2();
      const hall = plan.salles[0]!;
      hall.ouvertures.push({ cellule: { x: 0, z: 0 }, direction: 'n', versSalle: 's2' });
      hall.pointsDeVue.push({ id: 'hall:porte:s2', salle: 'hall', position: [3, HAUTEUR_YEUX, 1.5], regard: [3, HAUTEUR_YEUX, -3], versSalle: 's2' });
      plan.salles.push(s2);
      await scene.ajouterSalle(s2, etatVisuel, oeuvre);
      noter('ajouterSalle(s2) terminé');
      ajouterBoutonsSalles();
    },
  ],
  montrer: [
    'Montrer la nouvelle salle s2',
    async () => {
      if (plan.salles.some((s) => s.id === 's2')) return;
      const s2 = salleS2();
      const hall = plan.salles[0]!;
      hall.ouvertures.push({ cellule: { x: 0, z: 0 }, direction: 'n', versSalle: 's2' });
      plan.salles.push(s2);
      await scene.montrerNouvelleSalle(s2, etatVisuel, oeuvre);
      noter('montrerNouvelleSalle(s2) terminé');
      ajouterBoutonsSalles();
    },
  ],
  entrer: ['Entrer dans s1', () => scene.entrerDans('s1').then(() => noter('entrerDans(s1) terminé'))],
  guider: [
    'Guider vers l’Accord / éteindre',
    () => {
      guide = guide ? null : 'accord-de-paris';
      scene.guider(guide);
      noter(`guider(${guide})`);
    },
  ],
  valeur: [
    'Mettre en valeur l’IA / éteindre',
    () => {
      enValeur = enValeur ? null : 'ia-generative';
      scene.mettreEnValeur(enValeur);
      noter(`mettreEnValeur(${enValeur})`);
    },
  ],
  vignettes: [
    'Planche de vignettes',
    async () => {
      planche.replaceChildren();
      planche.style.display = 'grid';
      for (const id of oeuvres.keys()) {
        const url = await scene.vignette(id);
        const figure = document.createElement('figure');
        figure.innerHTML = `<img alt="" width="128" height="128"><figcaption></figcaption>`;
        figure.querySelector('img')!.src = url;
        figure.querySelector('figcaption')!.textContent = `${id} (${etatVisuel(id) ?? '—'})`;
        planche.append(figure);
      }
      noter('vignettes prêtes');
    },
  ],
  monter: ['Remonter le plan', () => scene.monter(plan, etatVisuel, oeuvre)],
  perte: [
    'Perdre le contexte WebGL',
    () => {
      const gl = conteneur.querySelector('canvas')?.getContext('webgl2');
      const ext = gl?.getExtension('WEBGL_lose_context');
      ext?.loseContext();
      noter('contexte perdu');
      setTimeout(() => {
        ext?.restoreContext();
        noter('contexte rendu');
      }, 1000);
    },
  ],
  detruire: [
    'Détruire',
    () => {
      scene.detruire();
      noter('detruire()');
    },
  ],
};

/** Geste synthétique sur le canvas, en fractions de l'écran : toucher en (x, y), ou glisser de dx. */
function geste(x: number, y: number, dx = 0): void {
  const canvas = conteneur.querySelector('canvas');
  if (!canvas) return;
  const px = x * innerWidth;
  const py = y * innerHeight;
  const evt = (type: string, cx: number) => canvas.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', clientX: cx, clientY: py, bubbles: true }));
  evt('pointerdown', px);
  for (let i = 1; i <= 10; i++) if (dx) evt('pointermove', px + (dx * innerWidth * i) / 10);
  evt('pointerup', px + dx * innerWidth);
}

const outils = document.querySelector<HTMLDivElement>('#outils')!;
function bouton(texte: string, f: () => Promise<void> | void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = texte;
  b.addEventListener('click', () => void f());
  outils.append(b);
  return b;
}
for (const [, [texte, f]] of Object.entries(actions)) bouton(texte, f);
const boutonsSalles: HTMLButtonElement[] = [];
function ajouterBoutonsSalles(): void {
  for (const b of boutonsSalles.splice(0)) b.remove();
  for (const s of plan.salles) boutonsSalles.push(bouton(`Centre ${s.id}`, () => scene.allerA(`${s.id}:centre`)));
}
ajouterBoutonsSalles();

// Enchaînement automatique : ?etapes=s2,centre-s2&delai=800
const etapes = params.get('etapes')?.split(',').filter(Boolean) ?? [];
const delai = Number(params.get('delai') ?? 600);
void (async () => {
  for (const e of etapes) {
    await new Promise((r) => setTimeout(r, delai));
    if (e.startsWith('centre-')) void scene.allerA(`${e.slice(7)}:centre`);
    else if (e.startsWith('pv-')) void scene.allerA(e.slice(3));
    else if (e.startsWith('recul-')) void scene.prendreDuRecul(e.slice(6));
    else if (e.startsWith('toucher-')) {
      const [x, y] = e.slice(8).split('-').map(Number);
      geste(x ?? 0.5, y ?? 0.5);
    } else if (e.startsWith('glisser-')) geste(0.5, 0.6, Number(e.slice(8)));
    else void actions[e]?.[1]();
  }
})();
