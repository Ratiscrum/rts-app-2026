// Logo Ratiscope : construit public/ratiscope-embleme.svg à partir du rat de l'emblème 2026,
// puis rend les icônes PNG, le mot-symbole et la planche de contrôle.
// Usage : node design/logo.mjs
import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';

const racine = process.cwd();
// Emblèmes des éditions précédentes de l'équipe Ratiscrum (source du rat et de la planche de contrôle).
const da = `${racine}/design/emblemes-ratiscrum`;
const pub = `${racine}/public`;

// Le rat de 2026 à l'identique, sans le monocle (chaînette et deux octogones à la fin du groupe).
const source = readFileSync(`${da}/events_2026_emblem.svg`, 'utf8');
const debut = source.indexOf('<g transform="translate(66 106) scale(2.92)">');
const monocle = source.indexOf('<path d="M73,43L72,50');
const rat = source.slice(debut, monocle) + '</g>';

const etoile = (x, y, s) =>
  `<path transform="translate(${x} ${y}) scale(${s})" d="M0-40L9-9L40 0L9 9L0 40L-9 9L-40 0L-9-9Z" fill="#7ee8ff" stroke="#14101f" stroke-width="${(Math.min(7, 10 * s) / s).toFixed(2)}" stroke-linejoin="round"/>`;

// Lunette dans son repère : l'oculaire en 0 (sur l'œil du rat), l'objectif vers +x.
const contour = 'M-8-8H14L74-14L74-19L118-22L118 22L74 19L74 14L14 8H-8Z';
const lunette = `<g transform="translate(284 204) rotate(-52) scale(0.9)">
<path d="${contour}" fill="#14101f" stroke="#14101f" stroke-width="18" stroke-linejoin="round"/>
<polygon points="-8,-8 14,-8 14,0 -8,0" fill="#ffe08f"/><polygon points="-8,0 14,0 14,8 -8,8" fill="#d99a3a"/>
<polygon points="14,-8 74,-14 74,0" fill="#ffe08f"/><polygon points="14,-8 74,0 14,0" fill="#ffc861"/>
<polygon points="14,0 74,0 14,8" fill="#e8aa48"/><polygon points="14,8 74,0 74,14" fill="#c9852c"/>
<polygon points="74,-19 118,-22 96,-2" fill="#ffe08f"/><polygon points="74,-19 96,-2 74,0" fill="#ffc861"/>
<polygon points="118,-22 118,0 96,-2" fill="#ffc861"/><polygon points="74,0 96,-2 118,0 118,22 74,19" fill="#e8aa48"/>
<polygon points="74,19 118,22 96,10" fill="#c9852c"/>
<path d="M14-8V8M74-19V19" stroke="#14101f" stroke-width="5"/>
<ellipse cx="118" cy="0" rx="6" ry="20" fill="#7ee8ff" stroke="#14101f" stroke-width="5"/>
</g>`;

const embleme = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path d="M54 488V232a202 202 0 0 1 404 0v256Z" fill="#1c2350" stroke="#14101f" stroke-width="42" stroke-linejoin="round"/><path d="M54 488V232a202 202 0 0 1 404 0v256Z" fill="none" stroke="#ffc861" stroke-width="22" stroke-linejoin="round"/>${rat}
${lunette}
${etoile(390, 72, 0.9)}${etoile(150, 122, 0.5)}${etoile(206, 74, 0.38)}</svg>
`;
writeFileSync(`${pub}/ratiscope-embleme.svg`, embleme);
console.log('public/ratiscope-embleme.svg');

// Favicon : l'arche, la lunette et l'étoile, sans le rat (illisible sous 32 px).
const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <path d="M7 61V30a25 25 0 0 1 50 0v31Z" fill="#1c2350" stroke="#14101f" stroke-width="6" stroke-linejoin="round"/>
  <path d="M7 61V30a25 25 0 0 1 50 0v31Z" fill="none" stroke="#ffc861" stroke-width="3" stroke-linejoin="round"/>
  <g transform="translate(19 50) rotate(-52)">
    <path d="M0-4.5L22-6.5V-9H36V9H22V6.5L0 4.5Z" fill="#ffc861" stroke="#14101f" stroke-width="3" stroke-linejoin="round"/>
    <path d="M22-6.5V6.5" stroke="#14101f" stroke-width="2.5"/>
  </g>
  <path transform="translate(47 15)" d="M0-15L3.5-3.5L15 0L3.5 3.5L0 15L-3.5 3.5L-15 0L-3.5-3.5Z" fill="#7ee8ff" stroke="#14101f" stroke-width="2.5" stroke-linejoin="round"/>
</svg>
`;
writeFileSync(`${pub}/favicon.svg`, favicon);
console.log('public/favicon.svg');

const police = `${racine}/node_modules/@fontsource-variable/fraunces/files/fraunces-latin-opsz-normal.woff2`;
const page = (corps, fond = 'transparent') => `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:'Fraunces Variable';src:url('file://${police}') format('woff2');font-weight:100 900}
html,body{margin:0;background:${fond}}
</style></head><body>${corps}</body></html>`;

const navigateur = await chromium.launch();
async function rendre(html, largeur, hauteur, sortie, transparent = true) {
  const p = await navigateur.newPage({ viewport: { width: largeur, height: hauteur } });
  const fichier = `${da}/.rendu-${process.pid}.html`;
  writeFileSync(fichier, html);
  await p.goto('file://' + fichier);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(200);
  await p.screenshot({ path: sortie, omitBackground: transparent });
  await p.close();
  (await import('node:fs')).rmSync(fichier);
  console.log(sortie.replace(racine + '/', ''));
}
const img = (src, t) => `<img src="file://${src}" width="${t}" height="${t}" style="display:block">`;

for (const t of [512, 192]) await rendre(page(img(`${pub}/ratiscope-embleme.svg`, t)), t, t, `${pub}/icone-${t}.png`);
// apple-touch-icon : iOS ne garde pas la transparence, on pose l'emblème sur la nuit.
await rendre(page(`<div style="padding:12px">${img(`${pub}/ratiscope-embleme.svg`, 156)}</div>`, '#070b1a'), 180, 180, `${pub}/icone-180.png`, false);

export const motSymbole = (taille) => `<div style="display:flex;align-items:center;gap:${taille * 0.12}px">
${img(`${pub}/ratiscope-embleme.svg`, taille)}
<div style="font-family:'Fraunces Variable',Georgia,serif;paint-order:stroke fill;-webkit-text-stroke:${taille * 0.03}px #14101f;stroke-linejoin:round">
<div style="font-weight:700;font-size:${taille * 0.44}px;line-height:1;letter-spacing:-0.01em;font-variation-settings:'opsz' 144"><span style="color:#ffc861">Rati</span><span style="color:#7ee8ff">scope</span></div>
<div style="font-weight:500;font-size:${taille * 0.1}px;color:#eef1ff;-webkit-text-stroke:${taille * 0.008}px #14101f;margin-top:${taille * 0.04}px;letter-spacing:0.04em">le musée des souvenirs</div>
</div></div>`;
await rendre(page(`<div style="padding:30px 40px">${motSymbole(340)}</div>`), 1200, 400, `${pub}/ratiscope-logo.png`);

const fig = (src, legende, t = 200) => `<figure style="margin:0;text-align:center">${img(src, t)}<figcaption>${legende}</figcaption></figure>`;
const annees = [2021, 2022, 2023, 2024, 2026].map((a) => fig(`${da}/events_${a}_emblem.svg`, a)).join('');
const petits = [16, 32, 48].map((t) => `<figure style="margin:0;text-align:center">${img(`${pub}/favicon.svg`, t)}<figcaption>${t} px</figcaption></figure>`).join('');
const petitsNuit = [16, 32, 48].map((t) => img(`${pub}/favicon.svg`, t)).join('');
const embleme48 = img(`${pub}/ratiscope-embleme.svg`, 48);
await rendre(page(`<div style="padding:16px;font:14px system-ui;color:#14101f">
<div style="display:flex;gap:16px;align-items:end">${annees}${fig(`${pub}/ratiscope-embleme.svg`, '<b>Ratiscope</b>')}</div>
<div style="display:flex;gap:24px;align-items:end;margin-top:24px">${petits}
<div style="display:flex;gap:12px;align-items:end;background:#070b1a;padding:10px;border-radius:8px">${petitsNuit}${embleme48}</div>
<span>favicon 16 / 32 / 48 px, puis sur fond nuit avec l’emblème à 48 px</span></div>
</div>`, '#e9e6df'), 1300, 400, `${racine}/captures/planche-ratiscope.png`, false);
await navigateur.close();
