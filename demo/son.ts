/** Démo du son : activer l'ambiance, déclencher chaque effet, couper et rétablir. */
import type { EvenementSonore } from '../src/contracts';
import { creerSon } from '../src/son';

const EFFETS: Record<EvenementSonore, string> = {
  'lien-reussi': 'Lien réussi',
  'lien-rate': 'Lien raté',
  materialisation: 'Matérialisation',
  salle: 'Nouvelle salle',
  decouverte: 'Découverte',
  indice: 'Indice',
};

const son = creerSon();
const boutonActiver = document.getElementById('activer') as HTMLButtonElement;
const boutonCouper = document.getElementById('couper') as HTMLButtonElement;
const zoneEffets = document.getElementById('effets') as HTMLDivElement;
const etat = document.getElementById('etat') as HTMLParagraphElement;
let coupe = false;

boutonActiver.addEventListener('click', () => {
  son.activer();
  boutonActiver.disabled = true;
  boutonCouper.disabled = false;
  etat.textContent = 'Son actif : l’ambiance monte en quelques secondes.';
});

boutonCouper.addEventListener('click', () => {
  coupe = !coupe;
  son.couper(coupe);
  boutonCouper.textContent = coupe ? 'Rétablir' : 'Couper';
  etat.textContent = coupe ? 'Son coupé.' : 'Son rétabli.';
});

for (const [evenement, libelle] of Object.entries(EFFETS) as [EvenementSonore, string][]) {
  const bouton = document.createElement('button');
  bouton.type = 'button';
  bouton.textContent = libelle;
  bouton.addEventListener('click', () => {
    son.activer();
    son.jouer(evenement);
  });
  zoneEffets.append(bouton);
}

// Avant toute activation, jouer() doit rester muet et sans erreur.
son.jouer('lien-reussi');
