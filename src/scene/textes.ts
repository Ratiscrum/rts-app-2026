/** Textes peints sur canvas : petit cartel 3D au pied des œuvres et nom de la salle sur un mur. */
import * as THREE from 'three';
import type { EtatVisuel, Oeuvre } from '../contracts';
import { PALETTE } from '../palette';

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

/** Nom de la salle, lumineux, souligné d'un filet doré. */
export function peindreNom(c: HTMLCanvasElement, nom: string): void {
  const ctx = contexte(c);
  const { width: l, height: h } = c;
  ctx.clearRect(0, 0, l, h);
  let taille = 92;
  ctx.font = `500 ${taille}px ${POLICE_TITRE}`;
  while (ctx.measureText(nom).width > l - 120 && taille > 40) {
    taille -= 4;
    ctx.font = `500 ${taille}px ${POLICE_TITRE}`;
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = PALETTE.lumiere;
  ctx.shadowBlur = 24;
  ctx.fillStyle = PALETTE.texte;
  ctx.fillText(nom, l / 2, h / 2 - 14);
  ctx.shadowBlur = 0;
  const w = Math.min(ctx.measureText(nom).width * 0.6, l - 200);
  const g = ctx.createLinearGradient(l / 2 - w / 2, 0, l / 2 + w / 2, 0);
  g.addColorStop(0, 'rgba(255, 213, 138, 0)');
  g.addColorStop(0.5, 'rgba(255, 213, 138, 0.9)');
  g.addColorStop(1, 'rgba(255, 213, 138, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(l / 2 - w / 2, h - 34, w, 3);
}
