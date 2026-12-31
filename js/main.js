import B64 from './contenu.js';
import { h, typo, decoder, svgCadenas, sello, son, vibrer, confettis, aleatoire, formulaireReponse } from './utils.js';
import { descifrar } from './coffre.js';
import * as llave from './enigmes/llave.js';
import * as question from './enigmes/question.js';
import * as rebus from './enigmes/rebus.js';
import * as anagramme from './enigmes/anagramme.js';
import * as motus from './enigmes/motus.js';
import * as morse from './enigmes/morse.js';
import * as taquin from './enigmes/taquin.js';
import { afficherRevelation } from './revelation.js';
import { afficherVoyage } from './voyage.js';

const C = decoder(B64);
const ENIGMES = { question, rebus, anagramme, motus, morse, taquin };
const NB = C.cadenas.length;

// Pantallas: 0 = inicio (bienvenida, buscar la llave y responder a la puerta), 1..NB = candados,
// COFFRE = contraseña del sobre, VOYAGE = las tres elecciones, REVELATION = el regalo.
const COFFRE = NB + 1;
const VOYAGE = NB + 2;
const REVELATION = NB + 3;

const CLE = 'siete-candados-v3';
const params = new URLSearchParams(location.search);

const etatInitial = () => ({
  ecran: 0, aides: Array(NB).fill(0), erreurs: 0, choix: {}, inicio: false, lumos: false, llave: false, clave: null, entradas: false,
});

if (params.has('reset')) {
  try { localStorage.removeItem(CLE); } catch {}
  params.delete('reset');
  const reste = params.toString();
  history.replaceState(null, '', location.pathname + (reste ? `?${reste}` : ''));
}

history.scrollRestoration = 'manual';

let etat = charger();
let secreto = null; // { voyage, revelation }, solo tras descifrarlo con la contraseña
let repaso = null; // candado ya abierto que se está volviendo a ver (no se guarda)
let vuelos = null; // elecciones al probar otros vuelos desde la carta final (no se guardan)

function charger() {
  try {
    const sauve = JSON.parse(localStorage.getItem(CLE));
    if (sauve && Number.isInteger(sauve.ecran)) return { ...etatInitial(), ...sauve };
  } catch {}
  return etatInitial();
}

function sauver() {
  try { localStorage.setItem(CLE, JSON.stringify(etat)); } catch {}
}

const ecranEl = document.getElementById('ecran');
const carnetEl = document.getElementById('carnet');
const modaleEl = document.getElementById('modale');
const rangee = document.getElementById('rangee-cadenas');
const boutonSon = document.getElementById('bouton-son');

rangee.style.setProperty('--n', NB);
rangee.append(...C.cadenas.map((_, i) => h('li', {},
  h('button', {
    type: 'button', 'aria-label': `Candado ${i + 1}`,
    onclick: (e) => {
      e.currentTarget.blur(); // si no, Enter volvería al botón en vez de enviar el wordle
      irACandado(i);
    },
  }, svgCadenas(), sello(i + 1)))));

// Los candados abiertos se pueden repasar; los que faltan siguen cerrados.
function irACandado(i) {
  const destino = i < etat.ecran - 1 ? i : null;
  if (destino === repaso) return;
  son.clic();
  repaso = destino;
  afficher();
}

function afficher() {
  fermerModale();
  if (etat.ecran > COFFRE && !secreto) etat.ecran = COFFRE;
  rangee.hidden = etat.ecran === 0;
  const ouverts = Math.min(NB, Math.max(0, etat.ecran - 1));
  [...rangee.children].forEach((li, i) => {
    li.classList.toggle('ouvert', i < ouverts);
    li.classList.toggle('actuel', i === etat.ecran - 1);
    li.classList.toggle('viendo', i === repaso);
    li.firstChild.disabled = i > etat.ecran - 1;
  });
  majCarnet(ouverts);
  ecranEl.replaceChildren();
  window.scrollTo(0, 0);
  if (repaso !== null) cadenas(repaso, true);
  else if (etat.ecran === 0) (!etat.inicio ? bienvenida : !etat.llave ? accueil : porte)();
  else if (etat.ecran <= NB) cadenas(etat.ecran - 1);
  else if (etat.ecran === COFFRE) coffre();
  else if (etat.ecran === VOYAGE || vuelos) voyage();
  else afficherRevelation(ecranEl, secreto.revelation, etat, { sauver, recommencer, probarVuelos });
}

function probarVuelos() {
  son.clic();
  vuelos = { choix: {} };
  afficher();
}

// La llave abre la puerta, pero la aldaba hace una pregunta. Intentos ilimitados.
function porte() {
  const P = C.porte;
  const zone = h('div', { class: 'enigme' });
  const retour = h('p', { class: 'retour', role: 'status', 'aria-live': 'polite' });
  const carte = h('section', { class: 'carte accueil' },
    h('div', { class: 'cadeau', 'aria-hidden': 'true' }, '🚪'),
    h('h1', {}, P.titre),
    h('p', { class: 'consigne' }, P.consigne),
    h('h2', {}, P.question),
    zone,
    retour);
  ecranEl.append(carte);
  const api = creerApi(carte, retour, () => {
    son.succes();
    etat.ecran = 1;
    sauver();
    setTimeout(afficher, 700);
  });
  question.monter(zone, { mode: 'choix', options: P.options }, api);
}

function bienvenida() {
  const B = C.bienvenida;
  // iOS solo deja reproducir audio tras un gesto: no se activa nada antes del primer toque.
  if (son.pret) son.bienvenue();
  else document.addEventListener('click', () => { son.activer(); son.bienvenue(); }, { once: true });
  ecranEl.append(h('section', { class: 'carte accueil' },
    h('div', { class: 'cadeau', 'aria-hidden': 'true' }, '🦉'),
    h('h1', {}, B.titre),
    B.texte.map((t) => h('p', {}, t)),
    h('button', {
      class: 'bouton', type: 'button',
      onclick: () => {
        etat.inicio = true;
        sauver();
        afficher();
      },
    }, B.bouton)));
}

// La habitación empieza a oscuras: primero hay que lanzar el hechizo de luz (lumos).
function accueil() {
  const A = C.accueil;
  const zone = h('div', { class: 'enigme' });
  const retour = h('p', { class: 'retour', role: 'status', 'aria-live': 'polite' });
  const carte = h('section', { class: 'carte accueil' },
    h('h1', {}, A.titre),
    h('p', { class: 'reto' }, A.reto),
    A.texte.map((t) => h('p', { class: 'consigne' }, t)));

  const api = creerApi(carte, retour, () => {
    son.succes();
    vibrer(120);
    confettis('petit');
    etat.llave = true;
    sauver();
    ouvrirModale(
      h('img', { class: 'gran-llave', src: A.busqueda.llave, alt: '' }),
      h('p', { class: 'indice-grand' }, A.hallazgo.titre),
      h('p', {}, A.hallazgo.texte),
      h('button', { class: 'bouton', type: 'button', onclick: () => { son.clic(); afficher(); } }, A.hallazgo.bouton));
  });
  const escena = llave.monter(zone, A.busqueda, api, { encendida: etat.lumos });

  if (!etat.lumos) {
    const retourLuz = h('p', { class: 'retour', role: 'status', 'aria-live': 'polite' });
    const bloqueLuz = h('div', { class: 'pregunta-luz' }, h('h2', {}, A.luz.pregunta));
    const apiLuz = creerApi(bloqueLuz, retourLuz, () => {
      son.succes();
      vibrer(60);
      etat.lumos = true;
      sauver();
      escena.encender();
      bloqueLuz.remove();
    });
    bloqueLuz.append(formulaireReponse(apiLuz, A.luz.reponses, A.luz.placeholder), retourLuz);
    carte.append(bloqueLuz);
  }

  carte.append(zone, retour);
  ecranEl.append(carte);
}

// Contraseña que llega en un sobre. Sin pistas y sin límite de intentos: la cuenta atrás solo informa.
function coffre() {
  const K = C.coffre;
  const retour = h('p', { class: 'retour', role: 'status', 'aria-live': 'polite' });
  const cuenta = h('div', { class: 'cuenta', role: 'timer' });
  const campo = h('input', {
    class: 'champ', type: 'text', placeholder: K.placeholder, 'aria-label': K.placeholder, autocomplete: 'off',
    autocapitalize: 'characters', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'done',
  });
  const boton = h('button', { class: 'bouton', type: 'submit' }, K.bouton);
  const form = h('form', { class: 'formulaire', novalidate: true }, campo, boton);
  const carte = h('section', { class: 'carte accueil' },
    h('div', { class: 'cadeau', 'aria-hidden': 'true' }, '✉️'),
    h('h1', {}, K.titre),
    K.texte.map((t) => h('p', {}, t)),
    cuenta,
    form,
    retour);
  ecranEl.append(carte);

  const api = creerApi(carte, retour, () => {
    son.succes();
    vibrer(120);
    confettis('petit');
    etat.ecran = VOYAGE;
    sauver();
    setTimeout(afficher, 900);
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!campo.value.trim()) return campo.focus();
    if (!globalThis.crypto?.subtle) return api.info(K.inseguro);
    boton.disabled = true;
    const abierto = await descifrar(K.cifrado, campo.value);
    if (!carte.isConnected) return;
    if (abierto) {
      secreto = abierto;
      etat.clave = campo.value;
      campo.blur();
      api.info(K.correcta);
      api.reussite();
      return;
    }
    boton.disabled = false;
    api.erreur(aleatoire(K.erreurs));
    campo.select();
  });

  const fin = Date.parse(K.fecha);
  const actualizar = () => {
    if (!carte.isConnected) return clearInterval(reloj);
    const s = Math.ceil((fin - Date.now()) / 1000);
    if (s <= 0) {
      clearInterval(reloj);
      cuenta.replaceChildren(h('p', { class: 'cuenta-fin' }, K.llegado));
      return;
    }
    const partes = [[Math.floor(s / 86400), 'días'], [Math.floor(s / 3600) % 24, 'horas'], [Math.floor(s / 60) % 60, 'min'], [s % 60, 'seg']];
    cuenta.replaceChildren(...partes.map(([n, u]) => h('div', {}, h('strong', {}, String(n).padStart(2, '0')), h('small', {}, u))));
  };
  const reloj = setInterval(actualizar, 1000);
  actualizar();
}

// Ce que chaque énigme reçoit pour signaler une réussite ou une erreur.
function creerApi(carte, retour, surReussite, { contar = true } = {}) {
  let fini = false;
  return {
    son,
    vibrer,
    reussite() {
      if (fini) return;
      fini = true;
      surReussite();
    },
    erreur(message) {
      if (contar) {
        etat.erreurs++;
        sauver();
      }
      son.erreur();
      vibrer([50, 40, 50]);
      carte.classList.remove('secoue');
      void carte.offsetWidth;
      carte.classList.add('secoue');
      retour.className = 'retour retour-erreur';
      retour.textContent = typo(message || aleatoire(C.erreurs));
    },
    info(message) {
      retour.className = 'retour';
      retour.textContent = typo(message);
    },
  };
}

function cadenas(i, revisando = false) {
  const d = C.cadenas[i];
  const zone = h('div', { class: 'enigme' });
  const retour = h('p', { class: 'retour', role: 'status', 'aria-live': 'polite' });
  const listeAides = h('ul', { class: 'aides-liste' });
  const boutonAide = h('button', { class: 'bouton-lien', type: 'button' });
  const carte = h('section', { class: 'carte' },
    h('p', { class: 'surtitre' }, `Candado ${i + 1} de ${NB}${revisando ? ' · ya desbloqueado' : ''}`),
    h('h2', {}, d.titre),
    d.consigne && h('p', { class: 'consigne' }, d.consigne),
    zone,
    retour,
    d.aides.length > 0 && h('div', { class: 'aides' }, boutonAide, listeAides),
    revisando && h('div', { class: 'centre' }, h('button', {
      class: 'bouton', type: 'button',
      onclick: () => {
        son.clic();
        repaso = null;
        afficher();
      },
    }, etat.ecran <= NB ? `Volver al candado ${etat.ecran} →` : 'Volver adonde estaba →')));
  ecranEl.append(carte);

  const api = revisando
    ? creerApi(carte, retour, () => {
      son.succes();
      api.info('¡Correcto! Este candado ya estaba desbloqueado ✨');
    }, { contar: false })
    : creerApi(carte, retour, () => ouvrirCadenas(i));
  const enigme = ENIGMES[d.type].monter(zone, d, api) || {};

  // Las pistas orientan, pero nunca dan la solución: cuando se acaban, el botón desaparece.
  const majAides = () => {
    const n = etat.aides[i];
    listeAides.replaceChildren(...d.aides.slice(0, n).map((t) => h('li', {}, '💡 ', t)));
    boutonAide.hidden = revisando || n >= d.aides.length;
    boutonAide.textContent = n ? '¿Otra pista?' : '¿Necesitas una pista?';
  };
  for (let n = 1; n <= etat.aides[i]; n++) enigme.aide?.(n);
  majAides();
  boutonAide.addEventListener('click', () => {
    son.clic();
    etat.aides[i]++;
    sauver();
    enigme.aide?.(etat.aides[i]);
    majAides();
  });
}

function ouvrirCadenas(i) {
  const d = C.cadenas[i];
  son.succes();
  vibrer(120);
  confettis('petit');
  const li = rangee.children[i];
  li.classList.remove('actuel');
  li.classList.add('ouvert', 'saute');
  li.addEventListener('animationend', () => li.classList.remove('saute'), { once: true });
  etat.ecran = i + 2;
  repaso = null;
  sauver();
  majCarnet(i + 1, i);

  const grand = h('div', { class: 'grand-cadenas' }, svgCadenas());
  ouvrirModale(
    grand,
    h('p', { class: 'surtitre' }, '¡Candado desbloqueado!'),
    d.indice.photo && h('img', { class: 'indice-photo', src: d.indice.photo, alt: '' }),
    h('p', { class: 'indice-numero' }, `${i + 1} de ${NB}`),
    h('p', { class: 'indice-grand' }, d.indice.texte),
    h('button', {
      class: 'bouton', type: 'button',
      onclick: () => {
        son.clic();
        afficher();
      },
    }, i + 1 < NB ? 'Siguiente candado →' : 'La última puerta →'));
  setTimeout(() => grand.classList.add('ouvert'), 250);
}

function voyage() {
  if (vuelos) {
    afficherVoyage(ecranEl, secreto.voyage, vuelos, {
      sauver() {},
      ouvrirModale,
      fermerModale,
      volver() {
        son.clic();
        vuelos = null;
        afficher();
      },
    });
    return;
  }
  afficherVoyage(ecranEl, secreto.voyage, etat, {
    sauver,
    ouvrirModale,
    fermerModale,
    surReussite() {
      etat.ecran = REVELATION;
      sauver();
      afficher();
    },
  });
}

function majCarnet(ouverts, nouveau = -1) {
  carnetEl.hidden = etat.ecran === 0 || etat.ecran >= REVELATION;
  if (carnetEl.hidden) return;
  carnetEl.replaceChildren(
    h('h3', {}, `Desbloqueados · ${ouverts}/${NB}`),
    h('ol', {}, C.cadenas.map((c, k) => (k < ouverts
      ? h('li', { class: k === nouveau ? 'nouveau' : null },
        sello(k + 1), h('span', {}, c.indice.texte))
      : h('li', { class: 'vide' }, h('span', { class: 'emoji', 'aria-hidden': 'true' }, '🔒'), h('span', {}, '…'))))));
}

function ouvrirModale(...contenu) {
  modaleEl.replaceChildren(h('div', { class: 'modale-contenu', role: 'dialog', 'aria-modal': 'true' }, contenu));
  modaleEl.hidden = false;
  modaleEl.querySelector('button')?.focus({ preventScroll: true });
}

function fermerModale() {
  modaleEl.hidden = true;
  modaleEl.replaceChildren();
}

function recommencer() {
  if (!confirm('¿Empezar de nuevo desde el principio?')) return;
  etat = etatInitial();
  secreto = null;
  repaso = null;
  vuelos = null;
  sauver();
  afficher();
}

const majSon = () => {
  boutonSon.textContent = son.muet ? '🔇' : '🔊';
  boutonSon.setAttribute('aria-label', son.muet ? 'Activar el sonido' : 'Silenciar');
};
boutonSon.addEventListener('click', () => {
  son.activer();
  son.basculer();
  majSon();
  son.clic();
});
majSon();
// Los móviles pueden activar el audio con el primer toque (touchend) o una tecla, no solo con pointerdown.
for (const evento of ['pointerdown', 'touchend', 'keydown']) {
  document.addEventListener(evento, () => son.activer());
}
document.getElementById('recommencer').addEventListener('click', recommencer);


if (etat.clave && globalThis.crypto?.subtle) secreto = await descifrar(C.coffre.cifrado, etat.clave);
afficher();
