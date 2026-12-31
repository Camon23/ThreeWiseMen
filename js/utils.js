// Petites briques partagées par tout le jeu.

// Espacio de no separación delante de un emoji, para que nunca empiece solo una línea.
export const typo = (texte) => String(texte)
  .replace(/ (?=[\p{Extended_Pictographic}\p{Regional_Indicator}])/gu, '\u00a0');

export function h(tag, attrs, ...enfants) {
  const el = document.createElement(tag);
  for (const [cle, val] of Object.entries(attrs || {})) {
    if (val == null || val === false) continue;
    if (cle.startsWith('on') && typeof val === 'function') el.addEventListener(cle.slice(2), val);
    else if (cle === 'class') el.className = val;
    else if (cle === 'style' && typeof val === 'object') {
      for (const [prop, v] of Object.entries(val)) {
        el.style.setProperty(prop.startsWith('--') ? prop : prop.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`), v);
      }
    } else el.setAttribute(cle, val === true ? '' : val);
  }
  for (const enfant of enfants.flat()) {
    if (enfant != null && enfant !== false) el.append(enfant instanceof Node ? enfant : typo(enfant));
  }
  return el;
}

export function decoder(b64) {
  const octets = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(octets));
}

const ARTICLES = /^(?:el|la|los|las|un|una|unos|unas|de|del|mi|tu|es)\s+/;

// «¡Es el Hipogrifo!» → «hipogrifo»: sin tildes, mayúsculas, puntuación ni artículos.
export function normaliser(texte) {
  let t = String(texte).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ').trim();
  for (let avant = ''; avant !== t;) {
    avant = t;
    t = t.replace(ARTICLES, '');
  }
  return t;
}

const contient = (s, mot) => (Array.isArray(mot)
  ? mot.some((variante) => contient(s, variante))
  : s.includes(` ${normaliser(mot)} `));

// Una respuesta en forma de lista exige todos sus elementos, en cualquier orden:
// [["sopa", "crema"], "whisky"] acepta «whisky y una sopa».
export function correspond(saisie, reponses) {
  const s = ` ${normaliser(saisie)} `;
  return s.trim() !== '' && reponses.some((r) => (Array.isArray(r)
    ? r.every((mot) => contient(s, mot))
    : contient(s, r)));
}

export function melanger(liste) {
  const copie = [...liste];
  for (let i = copie.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copie[i], copie[j]] = [copie[j], copie[i]];
  }
  return copie;
}

export const aleatoire = (liste) => liste[Math.floor(Math.random() * liste.length)];

export function vibrer(motif) {
  try { navigator.vibrate?.(motif); } catch {}
}

const SVG_CADENAS = '<svg class="cadenas-svg" viewBox="0 0 24 24" aria-hidden="true">'
  + '<path class="anse" d="M7 11V7.5a5 5 0 0 1 10 0V11" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>'
  + '<rect x="4" y="11" width="16" height="11" rx="2.6" fill="currentColor"/>'
  + '<path class="trou" d="M12 14.8v3" stroke-width="2.2" stroke-linecap="round"/></svg>';

export function svgCadenas() {
  const modele = document.createElement('template');
  modele.innerHTML = SVG_CADENAS;
  return modele.content.firstElementChild;
}

// Número de un candado ya desbloqueado.
export const sello = (numero) => h('span', { class: 'sello' }, numero);

export function formulaireReponse(api, reponses, placeholder = 'Tu respuesta…') {
  const champ = h('input', {
    class: 'champ', type: 'text', placeholder, autocomplete: 'off', autocapitalize: 'off',
    autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'done', 'aria-label': 'Tu respuesta',
  });
  const form = h('form', { class: 'formulaire', novalidate: true },
    champ, h('button', { class: 'bouton', type: 'submit' }, 'Probar'));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!champ.value.trim()) return champ.focus();
    if (correspond(champ.value, reponses)) {
      champ.blur();
      api.reussite();
    } else {
      api.erreur();
      champ.select();
    }
  });
  return form;
}

// ---------- sons (WebAudio, aucun fichier à télécharger) ----------

let ctx = null;
let muet = false;
try { muet = localStorage.getItem('siete-candados-son') === 'off'; } catch {}

export const son = {
  get muet() { return muet; },

  basculer() {
    muet = !muet;
    try { localStorage.setItem('siete-candados-son', muet ? 'off' : 'on'); } catch {}
  },

  // Diagnóstico visible (temporal): qué pasa con el audio en cada gesto.
  registro: [],
  log(msg) {
    this.registro.push(`${new Date().toLocaleTimeString()} ${msg}`);
    if (this.registro.length > 8) this.registro.shift();
  },
  diagnostico() {
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
    return [
      `contexto: ${ctx ? ctx.state : 'no creado'}`,
      `muteado: ${muet ? 'sí' : 'no'}`,
      `audioSession: ${navigator.audioSession ? navigator.audioSession.type : 'no soportado'}`,
      `iOS: ${ios ? 'sí' : 'no'}`,
      `WebAudio: ${window.AudioContext || window.webkitAudioContext ? 'sí' : 'no'}`,
      ...this.registro,
    ].join('\n');
  },

  // Les navigateurs mobiles n'autorisent le son qu'après un geste de l'utilisatrice.
  activer() {
    if (!ctx) {
      const Contexte = window.AudioContext || window.webkitAudioContext;
      if (!Contexte) { this.log('sin WebAudio'); return; }
      ctx = new Contexte();
      this.log(`contexto creado: ${ctx.state}`);
    }
    // Safari (iPhone) : que el sonido suene aunque el interruptor de silencio esté activado.
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
    // iOS puede dejar el contexto en 'interrupted' además de 'suspended'.
    if (ctx.state !== 'running') ctx.resume().then(() => this.log(`reanudado: ${ctx.state}`), (e) => this.log(`error: ${e}`));
    // iOS desbloquea el audio reproduciendo un fragmento silencioso dentro del gesto.
    const fuente = ctx.createBufferSource();
    fuente.buffer = ctx.createBuffer(1, 1, 22050);
    fuente.connect(ctx.destination);
    fuente.start(0);
    this.log(`gesto: ${ctx.state}`);
  },

  note(freq, debut, duree, { type = 'sine', volume = 0.15, force = false } = {}) {
    if (!ctx || (muet && !force)) return;
    const t0 = ctx.currentTime + debut;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.01);
    gain.gain.setValueAtTime(volume, t0 + Math.max(0.012, duree - 0.03));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duree);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duree + 0.05);
  },

  clic() { this.note(880, 0, 0.05, { type: 'triangle', volume: 0.06 }); },

  succes() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, k) => this.note(f, k * 0.09, 0.22, { type: 'triangle' }));
  },

  erreur() {
    this.note(220, 0, 0.12, { type: 'square', volume: 0.05 });
    this.note(164.81, 0.13, 0.22, { type: 'square', volume: 0.05 });
  },

  fanfare() {
    [[523.25, 0, 0.16], [523.25, 0.18, 0.16], [523.25, 0.36, 0.16], [698.46, 0.54, 0.5],
      [880, 1.06, 0.2], [783.99, 1.28, 0.2], [1046.5, 1.5, 0.9]]
      .forEach(([f, t, d]) => this.note(f, t, d, { type: 'triangle', volume: 0.14 }));
  },

  get pret() { return ctx?.state === 'running'; },

  // Melodía original de bienvenida, con timbre de caja de música (cada nota suma su octava).
  bienvenue() {
    const air = [
      [440, 1], [523.25, 1], [659.25, 1], [622.25, 2], [523.25, 1], [493.88, 3],
      [415.3, 1], [493.88, 1], [587.33, 1], [523.25, 2], [440, 1], [659.25, 3],
      [698.46, 1], [659.25, 1], [587.33, 1], [523.25, 1], [493.88, 1], [415.3, 1], [440, 4],
    ];
    const temps = 0.24;
    let t = 0.05;
    for (const [f, d] of air) {
      this.note(f, t, d * temps * 0.95, { type: 'triangle', volume: 0.1 });
      this.note(f * 2, t, d * temps * 0.6, { volume: 0.05 });
      t += d * temps;
    }
  },

  // Joue le morse (même si le son est coupé : c'est elle qui a demandé à écouter)
  // et prévient à chaque symbole pour l'allumer à l'écran.
  morse(lettres, surSymbole) {
    this.activer();
    this.log(`morse: ${ctx ? ctx.state : 'sin contexto'}`);
    const u = 0.11;
    let t = 0.1;
    let k = 0;
    for (const lettre of lettres) {
      for (const s of lettre) {
        const duree = s === '.' ? u : 3 * u;
        const idx = k++;
        this.note(640, t, duree, { type: 'triangle', volume: 0.5, force: true });
        setTimeout(() => surSymbole(idx, true), t * 1000);
        setTimeout(() => surSymbole(idx, false), (t + duree) * 1000);
        t += duree + u;
      }
      t += 2 * u;
    }
    return new Promise((ok) => setTimeout(ok, t * 1000));
  },
};

// ---------- confettis (canvas-confetti, chargé dans index.html) ----------

const COULEURS = ['#e0b04b', '#ffe3a0', '#a3262a', '#ffffff', '#7a52b8', '#2f8f63'];

export function confettis(type = 'petit') {
  const tirer = window.confetti;
  if (!tirer) return;
  const base = { colors: COULEURS, zIndex: 1000, disableForReducedMotion: true };
  if (type === 'petit') {
    tirer({ ...base, particleCount: 90, spread: 75, startVelocity: 38, origin: { y: 0.3 } });
    return;
  }
  tirer({ ...base, particleCount: 180, spread: 110, startVelocity: 50, origin: { y: 0.35 } });
  const fin = Date.now() + 2800;
  (function canons() {
    tirer({ ...base, particleCount: 5, angle: 60, spread: 55, origin: { x: 0, y: 0.75 } });
    tirer({ ...base, particleCount: 5, angle: 120, spread: 55, origin: { x: 1, y: 0.75 } });
    if (Date.now() < fin) requestAnimationFrame(canons);
  })();
}
