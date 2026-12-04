/**
 * Son du musée, entièrement généré avec la Web Audio API : une nappe d'ambiance qui ne se répète
 * jamais (accords tirés au hasard, durées variables, filtre qui respire) et six effets courts.
 *
 * Graphe : nappe → filtre → bus ambiance ┐
 *          scintillements → bus ambiance ├→ maître → compresseur → sortie
 *          effets ───────────────────────┘     ↑
 *          (envois) → écho (retard bouclé filtré)
 * Rien n'est audible tant que `activer()` n'a pas créé le contexte. Coupé ou page cachée,
 * le contexte est suspendu après un fondu : aucun calcul audio.
 */
import type { CreerSon, EvenementSonore, Son } from '../contracts';
import { aleatoire, choisir, type Aleatoire } from '../aleatoire';

/** Niveaux (amplitude linéaire, 1 = pleine échelle). L'ambiance reste environ 12 dB sous les effets. */
const NIVEAU_AMBIANCE = 0.55;
const NIVEAU_NOTE_NAPPE = 0.035;
const NIVEAU_BASSE = 0.05;
const NIVEAU_ECHO = 0.45;

/** Accords de la nappe (MIDI) : basse et quatre notes, couleurs de ré mineur avec un emprunt lydien. */
const ACCORDS: readonly { basse: number; notes: readonly number[] }[] = [
  { basse: 38, notes: [53, 57, 60, 64] }, // ré m9
  { basse: 46, notes: [50, 53, 57, 62] }, // si♭ maj7
  { basse: 43, notes: [53, 57, 58, 62] }, // sol m9
  { basse: 41, notes: [52, 57, 59, 64] }, // fa maj7♯11
  { basse: 45, notes: [52, 55, 57, 62] }, // la m7sus4
  { basse: 39, notes: [55, 58, 62, 69] }, // mi♭ maj7♯11
];

const hz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

type ContexteAudio = typeof AudioContext;

function constructeurAudio(): ContexteAudio | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { AudioContext?: ContexteAudio; webkitAudioContext?: ContexteAudio };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

interface Moteur {
  ctx: AudioContext;
  maitre: GainNode;
  ambiance: GainNode;
  filtreNappe: BiquadFilterNode;
  effets: GainNode;
  echo: GainNode;
  bruit: AudioBuffer;
  rng: Aleatoire;
}

function construireMoteur(ctx: AudioContext, rng: Aleatoire): Moteur {
  const compresseur = ctx.createDynamicsCompressor();
  compresseur.threshold.value = -12;
  compresseur.ratio.value = 4;
  compresseur.connect(ctx.destination);

  const maitre = ctx.createGain();
  maitre.gain.value = 0;
  maitre.connect(compresseur);

  // Écho : retard bouclé à travers un passe-bas, chaque répétition plus sombre que la précédente.
  const echo = ctx.createGain();
  echo.gain.value = NIVEAU_ECHO;
  const retard = ctx.createDelay(1);
  retard.delayTime.value = 0.43;
  const sombre = ctx.createBiquadFilter();
  sombre.type = 'lowpass';
  sombre.frequency.value = 2200;
  const reinjection = ctx.createGain();
  reinjection.gain.value = 0.42;
  echo.connect(retard).connect(sombre).connect(reinjection).connect(retard);
  sombre.connect(maitre);

  const ambiance = ctx.createGain();
  ambiance.gain.value = 0;
  ambiance.connect(maitre);
  const envoiAmbiance = ctx.createGain();
  envoiAmbiance.gain.value = 0.35;
  ambiance.connect(envoiAmbiance).connect(echo);

  // Filtre de la nappe : sa fréquence de coupure respire sur un cycle d'environ 50 s.
  const filtreNappe = ctx.createBiquadFilter();
  filtreNappe.type = 'lowpass';
  filtreNappe.frequency.value = 850;
  filtreNappe.Q.value = 0.5;
  filtreNappe.connect(ambiance);
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.02;
  const profondeur = ctx.createGain();
  profondeur.gain.value = 300;
  lfo.connect(profondeur).connect(filtreNappe.frequency);
  lfo.start();

  const effets = ctx.createGain();
  effets.connect(maitre);
  const envoiEffets = ctx.createGain();
  envoiEffets.gain.value = 0.5;
  effets.connect(envoiEffets).connect(echo);

  const bruit = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const donnees = bruit.getChannelData(0);
  for (let i = 0; i < donnees.length; i++) donnees[i] = rng() * 2 - 1;

  return { ctx, maitre, ambiance, filtreNappe, effets, echo, bruit, rng };
}

interface Note {
  frequence: number;
  /** Instant de départ (secondes, horloge du contexte). */
  debut: number;
  attaque: number;
  /** Temps passé au pic avant la chute (0 par défaut). */
  tenue?: number;
  /** Durée de la chute exponentielle après l'attaque et la tenue. */
  chute: number;
  pic: number;
  forme?: OscillatorType;
  /** Fréquence atteinte à la fin de la note (glissando exponentiel). */
  versFrequence?: number;
  desaccord?: number;
}

/** Un oscillateur et son enveloppe, déconnectés dès la fin de la note. */
function note(ctx: AudioContext, sortie: AudioNode, n: Note): void {
  const osc = ctx.createOscillator();
  osc.type = n.forme ?? 'sine';
  const sommet = n.debut + n.attaque;
  const fin = sommet + (n.tenue ?? 0) + n.chute;
  osc.frequency.setValueAtTime(n.frequence, n.debut);
  if (n.versFrequence) osc.frequency.exponentialRampToValueAtTime(n.versFrequence, fin);
  if (n.desaccord) osc.detune.value = n.desaccord;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, n.debut);
  gain.gain.linearRampToValueAtTime(n.pic, sommet);
  if (n.tenue) gain.gain.setValueAtTime(n.pic, sommet + n.tenue);
  gain.gain.exponentialRampToValueAtTime(0.0001, fin);
  osc.connect(gain).connect(sortie);
  osc.start(n.debut);
  osc.stop(fin + 0.05);
  osc.onended = () => {
    osc.disconnect();
    gain.disconnect();
  };
}

/** Note de cloche : fondamentale et partiel inharmonique (×2,76) qui s'éteint plus vite. */
function cloche(ctx: AudioContext, sortie: AudioNode, frequence: number, debut: number, pic: number, chute: number): void {
  note(ctx, sortie, { frequence, debut, attaque: 0.004, chute, pic });
  note(ctx, sortie, { frequence: frequence * 2.76, debut, attaque: 0.002, chute: chute * 0.4, pic: pic * 0.25 });
}

interface Souffle {
  debut: number;
  attaque: number;
  chute: number;
  pic: number;
  type: BiquadFilterType;
  frequence: number;
  versFrequence?: number;
  q?: number;
  /** Fréquence (Hz) à laquelle le souffle est haché, pour un grésillement. */
  hachage?: number;
}

/** Bruit blanc filtré avec enveloppe, éventuellement haché par une onde carrée. */
function souffle(m: Moteur, sortie: AudioNode, s: Souffle): void {
  const { ctx } = m;
  const source = ctx.createBufferSource();
  source.buffer = m.bruit;
  source.loop = true;
  const filtre = ctx.createBiquadFilter();
  filtre.type = s.type;
  filtre.Q.value = s.q ?? 0.7;
  const fin = s.debut + s.attaque + s.chute;
  filtre.frequency.setValueAtTime(s.frequence, s.debut);
  if (s.versFrequence) filtre.frequency.exponentialRampToValueAtTime(s.versFrequence, fin);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, s.debut);
  gain.gain.linearRampToValueAtTime(s.pic, s.debut + s.attaque);
  gain.gain.exponentialRampToValueAtTime(0.0001, fin);
  source.connect(filtre).connect(gain);
  const noeuds: AudioNode[] = [source, filtre, gain];
  if (s.hachage) {
    // Gain qui oscille entre 0,3 et 1 : le bruit crépite sans jamais repasser au-dessus de son enveloppe.
    const hache = ctx.createGain();
    hache.gain.value = 0.65;
    const carre = ctx.createOscillator();
    carre.type = 'square';
    carre.frequency.value = s.hachage;
    const profondeur = ctx.createGain();
    profondeur.gain.value = 0.35;
    carre.connect(profondeur).connect(hache.gain);
    carre.start(s.debut);
    carre.stop(fin + 0.05);
    gain.connect(hache).connect(sortie);
    noeuds.push(hache, carre, profondeur);
  } else {
    gain.connect(sortie);
  }
  source.start(s.debut, m.rng() * 0.9);
  source.stop(fin + 0.05);
  source.onended = () => {
    for (const n of noeuds) n.disconnect();
  };
}

const EFFETS: Record<EvenementSonore, (m: Moteur, t: number) => void> = {
  // Carillon lumineux : quatre cloches montantes (la, ré, fa♯, la), la dernière plus longue.
  'lien-reussi': (m, t) => {
    [81, 86, 90, 93].forEach((midi, i) => cloche(m.ctx, m.effets, hz(midi), t + i * 0.075, 0.1, i === 3 ? 2.2 : 1.4));
  },
  // Grésillement bref et doux : bruit en bande médium haché à 30 Hz, sur une petite note qui descend.
  'lien-rate': (m, t) => {
    souffle(m, m.effets, { debut: t, attaque: 0.02, chute: 0.3, pic: 0.2, type: 'bandpass', frequence: 1400, versFrequence: 900, q: 1.2, hachage: 30 });
    note(m.ctx, m.effets, { frequence: hz(57), versFrequence: hz(52), debut: t, attaque: 0.015, chute: 0.35, pic: 0.07, forme: 'triangle' });
  },
  // Montée de 1,5 s : deux triangles désaccordés glissent d'une octave, un souffle s'ouvre avec eux.
  materialisation: (m, t) => {
    for (const desaccord of [-7, 7]) {
      note(m.ctx, m.effets, { frequence: hz(62), versFrequence: hz(74), debut: t, attaque: 1.3, chute: 0.5, pic: 0.045, forme: 'triangle', desaccord });
    }
    souffle(m, m.effets, { debut: t, attaque: 1.3, chute: 0.4, pic: 0.3, type: 'bandpass', frequence: 500, versFrequence: 4000, q: 2 });
  },
  // Souffle grave d'une porte qui s'ouvre : bruit sous 450 Hz qui se referme, ré grave et son octave.
  salle: (m, t) => {
    souffle(m, m.effets, { debut: t, attaque: 0.6, chute: 2.4, pic: 0.6, type: 'lowpass', frequence: 450, versFrequence: 120 });
    note(m.ctx, m.effets, { frequence: hz(38), debut: t, attaque: 0.5, chute: 2.5, pic: 0.1 });
    note(m.ctx, m.effets, { frequence: hz(50), debut: t, attaque: 0.5, chute: 2, pic: 0.06 });
  },
  // Petite note dorée : ré puis la aigus en cloche.
  decouverte: (m, t) => {
    cloche(m.ctx, m.effets, hz(86), t, 0.09, 1.2);
    cloche(m.ctx, m.effets, hz(93), t + 0.09, 0.06, 1.4);
  },
  // Scintillement interrogatif : quatre notes rapides qui finissent sur une quarte augmentée montante.
  indice: (m, t) => {
    [88, 91, 88, 94].forEach((midi, i) => {
      const derniere = i === 3;
      note(m.ctx, m.effets, {
        frequence: hz(midi),
        versFrequence: derniere ? hz(midi + 1) : undefined,
        debut: t + i * 0.07,
        attaque: 0.006,
        chute: derniere ? 0.9 : 0.35,
        pic: derniere ? 0.06 : 0.045,
      });
    });
  },
};

export const creerSon: CreerSon = () => {
  const Constructeur = constructeurAudio();
  const rng = aleatoire(Date.now());
  let moteur: Moteur | null = null;
  let coupe = false;
  let detruit = false;
  let minuterie: ReturnType<typeof setTimeout> | undefined;
  let suspension: ReturnType<typeof setTimeout> | undefined;
  let ambianceEnCours = false;
  let accordCourant = -1;
  let prochainAccord = 0;
  let prochainScintillement = 0;
  let reprise = false;

  const audible = (): boolean => moteur !== null && !coupe && !detruit && document.visibilityState !== 'hidden';

  function jouerAccord(m: Moteur, t: number, enchaine = true): number {
    let indice = Math.floor(rng() * ACCORDS.length);
    if (indice === accordCourant) indice = (indice + 1 + Math.floor(rng() * (ACCORDS.length - 1))) % ACCORDS.length;
    accordCourant = indice;
    const accord = ACCORDS[indice]!;
    // L'accord suivant monte pendant que celui-ci s'éteint : fondu enchaîné de plusieurs secondes.
    const duree = 9 + rng() * 6;
    const attaque = enchaine ? 4 + rng() * 2 : 0.8 + rng() * 0.4;
    const tenue = duree - attaque + 1;
    const chute = 7;
    for (const midi of accord.notes) {
      note(m.ctx, m.filtreNappe, {
        frequence: hz(midi),
        debut: t + rng() * 0.8,
        attaque,
        tenue,
        chute,
        pic: NIVEAU_NOTE_NAPPE * (0.8 + rng() * 0.4),
        forme: 'triangle',
        desaccord: (rng() - 0.5) * 10,
      });
    }
    note(m.ctx, m.filtreNappe, { frequence: hz(accord.basse), debut: t, attaque, tenue, chute, pic: NIVEAU_BASSE });
    return t + duree;
  }

  function scintiller(m: Moteur, t: number): void {
    const accord = ACCORDS[Math.max(0, accordCourant)]!;
    const midi = choisir(rng, accord.notes) + (rng() < 0.5 ? 24 : 36);
    note(m.ctx, m.ambiance, { frequence: hz(midi), debut: t, attaque: 0.04, chute: 2 + rng() * 1.5, pic: 0.012 + rng() * 0.01 });
  }

  /** Planificateur de la nappe : vérifie toutes les 500 ms s'il faut lancer un accord ou un scintillement. */
  function planifier(): void {
    minuterie = undefined;
    if (!moteur || !ambianceEnCours) return;
    const t = moteur.ctx.currentTime;
    if (moteur.ctx.state === 'running') {
      if (t + 1 >= prochainAccord) {
        prochainAccord = jouerAccord(moteur, Math.max(t + 0.1, prochainAccord), !reprise);
        reprise = false;
      }
      if (t >= prochainScintillement) {
        scintiller(moteur, t + 0.05);
        prochainScintillement = t + 3 + rng() * 6;
      }
    }
    minuterie = setTimeout(planifier, 500);
  }

  /** Accorde l'état du moteur (fondus, nappe, suspension) avec coupe, visibilité et activation. */
  function appliquer(): void {
    if (!moteur) return;
    const m = moteur;
    const t = m.ctx.currentTime;
    if (audible()) {
      clearTimeout(suspension);
      if (m.ctx.state !== 'running') m.ctx.resume().catch(() => undefined);
      m.maitre.gain.cancelScheduledValues(t);
      m.maitre.gain.setTargetAtTime(1, t, 0.05);
      if (!ambianceEnCours) {
        ambianceEnCours = true;
        m.ambiance.gain.cancelScheduledValues(t);
        m.ambiance.gain.setValueAtTime(0, t);
        m.ambiance.gain.linearRampToValueAtTime(NIVEAU_AMBIANCE, t + (reprise ? 1 : 6));
        prochainAccord = t;
        prochainScintillement = t + 4;
        planifier();
      }
    } else {
      if (ambianceEnCours) reprise = true;
      ambianceEnCours = false;
      clearTimeout(minuterie);
      minuterie = undefined;
      m.maitre.gain.cancelScheduledValues(t);
      m.maitre.gain.setTargetAtTime(0, t, 0.08);
      clearTimeout(suspension);
      suspension = setTimeout(() => {
        if (!audible() && !detruit && m.ctx.state === 'running') m.ctx.suspend().catch(() => undefined);
      }, 600);
    }
  }

  const surVisibilite = (): void => appliquer();
  if (Constructeur) document.addEventListener('visibilitychange', surVisibilite);

  const GESTES = ['pointerup', 'touchend', 'click'] as const;
  function retirerGestes(): void {
    for (const g of GESTES) document.removeEventListener(g, surGeste, true);
  }
  function surGeste(): void {
    if (detruit || !moteur) return retirerGestes();
    if (moteur.ctx.state === 'running') return retirerGestes();
    if (coupe) return;
    const m = moteur;
    m.ctx.resume().then(() => {
      if (m.ctx.state === 'running') retirerGestes();
    }).catch(() => undefined);
  }
  function armerGestes(): void {
    if (!moteur || moteur.ctx.state === 'running' || detruit) return;
    for (const g of GESTES) document.addEventListener(g, surGeste, true);
  }

  const son: Son = {
    activer() {
      if (detruit || !Constructeur) return;
      try {
        if (!moteur) moteur = construireMoteur(new Constructeur(), rng);
        const m = moteur;
        if (m.ctx.state !== 'running' && !coupe) {
          m.ctx.resume().then(() => {
            if (m.ctx.state !== 'running') armerGestes();
          }).catch(() => armerGestes());
          armerGestes();
        }
        appliquer();
      } catch {
        moteur = null;
      }
    },
    couper(c) {
      coupe = c;
      appliquer();
    },
    jouer(evenement) {
      if (!audible() || !moteur) return;
      try {
        EFFETS[evenement](moteur, moteur.ctx.currentTime + 0.01);
      } catch {
        // Le son ne doit jamais interrompre le jeu.
      }
    },
    detruire() {
      if (detruit) return;
      detruit = true;
      clearTimeout(minuterie);
      clearTimeout(suspension);
      document.removeEventListener('visibilitychange', surVisibilite);
      retirerGestes();
      moteur?.ctx.close().catch(() => undefined);
      moteur = null;
    },
  };
  return son;
};
