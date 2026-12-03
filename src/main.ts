import { DONNEES } from './data';
import { valider } from './data/validation';

const app = document.querySelector<HTMLDivElement>('#app');
if (app) {
  const { erreurs } = valider(DONNEES);
  app.textContent = `Le musée des souvenirs : ${DONNEES.oeuvres.length} œuvres, ${erreurs.length} erreur(s) dans le jeu de données.`;
}
