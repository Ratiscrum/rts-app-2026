/** Textes peints sur canvas : petit cartel 3D au pied des œuvres et nom de la salle sur un mur. */
import * as THREE from 'three';
import type { EtatVisuel, Oeuvre } from '../contracts';
import { PALETTE } from '../palette';
import { TEXTES_SCENE } from '../textes';

const POLICE_TITRE = '"Fraunces Variable", "Fraunces", Georgia, serif';
const POLICE_TEXTE = '"Atkinson Hyperlegible", system-ui, sans-serif';

function contexte(c: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D indisponible');
  return ctx;
}

/** Coupe le texte en lignes d'au plus `largeur` pixels. */
function lignes(ctx: CanvasRenderingContext2D, texte: string, largeur: number, max: number): string[] {
  const sortie: string[] = [];
  let courante = '';
  for (const mot of texte.split(' ')) {
    const essai = courante ? `${courante} ${mot}` : mot;
    if (ctx.measureText(essai).width <= largeur || !courante) courante = essai;
    else {
      sortie.push(courante);
      courante = mot;
    }
  }
  if (courante) sortie.push(courante);
  if (sortie.length > max) {
    sortie.length = max;
    sortie[max - 1] = `${sortie[max - 1]}…`;
  }
  return sortie;
}

export function peindreCartel(c: HTMLCanvasElement, oeuvre: Oeuvre, etat: EtatVisuel): void {
  const ctx = contexte(c);
  const { width: l, height: h } = c;
  ctx.clearRect(0, 0, l, h);
  ctx.fillStyle = 'rgba(10, 14, 32, 0.92)';
  ctx.fillRect(0, 0, l, h);
  const accent = etat === 'fantome' ? PALETTE.fantome : oeuvre.nature === 'souvenir' ? PALETTE.souvenir : PALETTE.reussite;
  ctx.strokeStyle = accent;
  ctx.globalAlpha = etat === 'trouvee' ? 0.9 : 0.45;
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, l - 12, h - 12);
  ctx.globalAlpha = 1;
  ctx.textBaseline = 'top';
  if (etat === 'fantome') {
    ctx.fillStyle = PALETTE.fantome;
    ctx.font = `600 46px ${POLICE_TEXTE}`;
    ctx.fillText('▒▒▒▒ ▒▒▒▒▒▒', 34, 52);
    ctx.globalAlpha = 0.6;
    ctx.fillText('▒▒ ▒▒▒▒▒▒▒', 34, 108);
  } else {
    ctx.fillStyle = etat === 'ombre' ? PALETTE.texteDoux : PALETTE.texte;
    ctx.font = `600 44px ${POLICE_TITRE}`;
    lignes(ctx, oeuvre.titre, l - 68, 2).forEach((ligne, i) => ctx.fillText(ligne, 34, 40 + i * 54));
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = accent;
  ctx.font = `700 36px ${POLICE_TEXTE}`;
  ctx.fillText(String(oeuvre.annee), 34, h - 72);
  if (etat === 'trouvee') {
    ctx.font = `40px ${POLICE_TEXTE}`;
    ctx.textAlign = 'right';
    ctx.fillText(oeuvre.emoji, l - 34, h - 76);
    ctx.textAlign = 'left';
  }
}

export function texteCartel(): { canvas: HTMLCanvasElement; texture: THREE.CanvasTexture } {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return { canvas, texture };
}

/** Nom de la salle, lumineux, souligné d'un filet doré ; en dessous, plus petit, le souvenir qui l'a ouverte. */
export function peindreNom(c: HTMLCanvasElement, nom: string, sousTitre: string | null): void {
  const ctx = contexte(c);
  const { width: l, height: h } = c;
  ctx.clearRect(0, 0, l, h);
  const ajuster = (texte: string, taille: number, poids: number, min: number): number => {
    ctx.font = `${poids} ${taille}px ${POLICE_TITRE}`;
    while (ctx.measureText(texte).width > l - 120 && taille > min) {
      taille -= 4;
      ctx.font = `${poids} ${taille}px ${POLICE_TITRE}`;
    }
    return taille;
  };
  const yNom = sousTitre ? h * 0.36 : h / 2 - 14;
  ajuster(nom, 120, 500, 48);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = PALETTE.lumiere;
  ctx.shadowBlur = 24;
  ctx.fillStyle = PALETTE.texte;
  ctx.fillText(nom, l / 2, yNom);
  ctx.shadowBlur = 0;
  const w = Math.min(ctx.measureText(nom).width * 0.8, l - 200);
  const g = ctx.createLinearGradient(l / 2 - w / 2, 0, l / 2 + w / 2, 0);
  g.addColorStop(0, 'rgba(255, 213, 138, 0)');
  g.addColorStop(0.5, 'rgba(255, 213, 138, 0.9)');
  g.addColorStop(1, 'rgba(255, 213, 138, 0)');
  ctx.fillStyle = g;
  const yFilet = sousTitre ? h * 0.58 : h - 34;
  ctx.fillRect(l / 2 - w / 2, yFilet, w, 3);
  if (sousTitre) {
    ajuster(sousTitre, 58, 400, 30);
    ctx.font = ctx.font.replace(/^400/, 'italic 400');
    ctx.fillStyle = PALETTE.texteDoux;
    ctx.fillText(sousTitre, l / 2, h * 0.76);
  }
}

/** Enseigne du hall : l'emblème du Ratiscope, son nom, et en dessous le nom du hall. */
export function peindreEnseigne(c: HTMLCanvasElement, embleme: HTMLImageElement | null, sousTitre: string): void {
  const ctx = contexte(c);
  const { width: l, height: h } = c;
  ctx.clearRect(0, 0, l, h);
  if (embleme?.complete && embleme.naturalWidth > 0) {
    ctx.shadowColor = PALETTE.lumiere;
    ctx.shadowBlur = 30;
    ctx.drawImage(embleme, l / 2 - 250, 30, 500, 500);
    ctx.shadowBlur = 0;
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = PALETTE.lumiere;
  ctx.shadowBlur = 24;
  ctx.fillStyle = PALETTE.texte;
  ctx.font = `600 150px ${POLICE_TITRE}`;
  ctx.fillText(TEXTES_SCENE.enseigne, l / 2, 660);
  ctx.shadowBlur = 0;
  const g = ctx.createLinearGradient(l / 2 - 300, 0, l / 2 + 300, 0);
  g.addColorStop(0, 'rgba(255, 213, 138, 0)');
  g.addColorStop(0.5, 'rgba(255, 213, 138, 0.9)');
  g.addColorStop(1, 'rgba(255, 213, 138, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(l / 2 - 300, 770, 600, 4);
  ctx.fillStyle = PALETTE.texteDoux;
  ctx.font = `italic 400 72px ${POLICE_TITRE}`;
  ctx.fillText(sousTitre, l / 2, 860);
}

/** Panneau au-dessus d'une porte : « → Salle 2 ». */
export function peindrePanneau(c: HTMLCanvasElement, nom: string): void {
  const ctx = contexte(c);
  const { width: l, height: h } = c;
  ctx.clearRect(0, 0, l, h);
  ctx.fillStyle = 'rgba(10, 14, 32, 0.85)';
  ctx.beginPath();
  ctx.roundRect(6, 6, l - 12, h - 12, 18);
  ctx.fill();
  ctx.strokeStyle = PALETTE.reussite;
  ctx.globalAlpha = 0.7;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = PALETTE.texte;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let taille = 64;
  ctx.font = `600 ${taille}px ${POLICE_TEXTE}`;
  const texte = `→ ${nom}`;
  while (ctx.measureText(texte).width > l - 60 && taille > 28) {
    taille -= 4;
    ctx.font = `600 ${taille}px ${POLICE_TEXTE}`;
  }
  ctx.fillText(texte, l / 2, h / 2 + 2);
}
