import { h, typo, confettis, son } from './utils.js';

const LEAFLET = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/';
const TUILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const TUILES_SECOURS = 'https://{s}.tile.openstreetmap.fr/osmfr/{z}/{x}/{y}.png';
const APERTURA = 3200; // ms hasta que la carta queda desplegada (ver .carta en style.css)
const reduit = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function afficherRevelation(ecran, R, etat, { sauver, recommencer, probarVuelos }) {
  const conteneurCarte = h('div', { class: 'carte-map', role: 'img', 'aria-label': R.carte.titre });
  const aides = etat.aides.reduce((a, b) => a + b, 0);
  const phraseAides = aides === 0 ? 'sin ninguna pista'
    : `con ${aides} ${aides > 1 ? 'pistas' : 'pista'}`;

  ecran.append(
    carta(R.carta, R.entradas, etat, sauver),
    h('section', { class: 'carte rev-carte' },
      h('h2', {}, R.carte.titre),
      conteneurCarte,
      h('p', { class: 'legende' }, R.carte.legende)),
    billet(R.billet),
    h('p', { class: 'stats' }, R.stats.replace('{aides}', phraseAides)),
    h('div', { class: 'rev-actions' },
      h('button', { class: 'bouton', type: 'button', onclick: probarVuelos }, '🧹 Probar otros vuelos'),
      h('button', {
        class: 'bouton', type: 'button',
        onclick: () => { confettis('grand'); son.fanfare(); },
      }, '✨ ¡Más magia!'),
      h('button', { class: 'bouton-lien clair', type: 'button', onclick: recommencer }, 'Jugar otra vez')));

  setTimeout(() => { confettis('grand'); son.fanfare(); }, reduit() ? 0 : APERTURA);
  window.scrollTo({ top: 0, behavior: 'instant' }); // que no se pierda la llegada del sobre
  dessinerCarte(conteneurCarte, R.carte).catch(() => carteDeSecours(conteneurCarte, R.carte));
}

// Una lechuza deja el sobre, se rompe el lacre y se despliega la carta de admisión.
function carta(K, entradas, etat, sauver) {
  const estado = h('p', { class: 'carta-estado', role: 'status', 'aria-live': 'polite' });
  const boton = h('button', { class: 'bouton', type: 'button' }, K.boton);
  const entregar = () => {
    boton.hidden = true;
    estado.textContent = typo(K.enviadas);
  };
  boton.addEventListener('click', () => {
    etat.entradas = true;
    sauver();
    entregar();
    if (entradas) descargar(entradas);
    confettis('grand');
    son.fanfare();
  });
  if (etat.entradas) entregar();
  return h('div', { class: 'carta-escena' },
    h('div', { class: 'sobre', 'aria-hidden': 'true' },
      h('div', { class: 'sobre-solapa' }),
      h('div', { class: 'sobre-lacre' }, '✦'),
      h('div', { class: 'sobre-lechuza' }, '🦉')),
    h('section', { class: 'carta' },
      h('p', { class: 'carta-membrete' }, K.membrete),
      h('p', { class: 'carta-saludo' }, K.saludo),
      h('h1', {}, K.titre),
      K.texte.map((t) => h('p', {}, t)),
      h('p', { class: 'carta-regalo' }, K.regalo),
      h('p', { class: 'signature' }, K.firma),
      boton,
      estado));
}

// El PDF viene cifrado dentro del contenido: aquí se decodifica y se guarda como archivo.
function descargar({ nom, base64 }) {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  const enlace = h('a', { href: url, download: nom });
  document.body.append(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function billet(B) {
  return h('section', { class: 'billet' },
    h('div', { class: 'billet-entete' }, h('span', {}, B.titre), h('span', {}, B.numero)),
    h('div', { class: 'billet-trajet' },
      h('div', {}, h('small', {}, 'Salida'), h('strong', {}, B.depart)),
      h('div', { class: 'billet-velo', 'aria-hidden': 'true' }, B.emoji),
      h('div', {}, h('small', {}, 'Llegada'), h('strong', {}, B.arrivee))),
    h('dl', { class: 'billet-champs' }, B.champs.map(([cle, valeur]) => h('div', {}, h('dt', {}, cle), h('dd', {}, valeur)))),
    h('p', { class: 'billet-talon' }, B.talon));
}

// ---------- carte Leaflet, chargée seulement ici pour ne rien dévoiler avant ----------

function charger(url) {
  return new Promise((ok, ko) => {
    const el = url.endsWith('.css') ? h('link', { rel: 'stylesheet', href: url }) : h('script', { src: url });
    el.onload = ok;
    el.onerror = ko;
    document.head.append(el);
  });
}

export const icone = (L, emoji, classe = 'repere') =>
  L.divIcon({ className: classe, html: `<span>${emoji}</span>`, iconSize: [34, 34], iconAnchor: [17, 17] });

// Ajoute des points intermédiaires pour que le tracé avance en douceur.
function densifier(points) {
  const longueur = points.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - points[i][0], p[1] - points[i][1]), 0);
  const pas = longueur / 300;
  const res = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / pas));
    for (let k = 1; k <= n; k++) res.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return res;
}

export function tracer(L, carte, mobile, points, style, duree) {
  const pts = densifier(points);
  const ligne = L.polyline(reduit() ? pts : [pts[0]], style).addTo(carte);
  if (reduit()) {
    mobile.setLatLng(pts[pts.length - 1]);
    return Promise.resolve();
  }
  return new Promise((ok) => {
    const debut = performance.now();
    const image = (t) => {
      const f = Math.min(1, (t - debut) / duree);
      const n = Math.max(1, Math.round(f * (pts.length - 1)));
      ligne.setLatLngs(pts.slice(0, n + 1));
      mobile.setLatLng(pts[n]);
      if (f < 1) requestAnimationFrame(image);
      else ok();
    };
    requestAnimationFrame(image);
  });
}

export async function chargerLeaflet() {
  if (!window.L) {
    await Promise.race([
      Promise.all([charger(`${LEAFLET}leaflet.min.css`), charger(`${LEAFLET}leaflet.min.js`)]),
      new Promise((_, ko) => setTimeout(() => ko(new Error('Leaflet trop lent')), 10000)),
    ]);
  }
  return window.L;
}

// Mapa vacío con el fondo estándar de OpenStreetMap, y OSM France si fallan las teselas.
export function nouvelleCarte(L, conteneur) {
  const carte = L.map(conteneur, { scrollWheelZoom: false, zoomSnap: 0.25, zoomControl: false });
  L.control.zoom({ position: 'topright' }).addTo(carte);
  carte.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>');
  const credits = '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';
  const fond = L.tileLayer(TUILES, { maxZoom: 19, attribution: credits });
  let tuilesRatees = 0;
  fond.on('tileerror', () => {
    if (++tuilesRatees !== 4) return;
    carte.removeLayer(fond);
    L.tileLayer(TUILES_SECOURS, { subdomains: 'abc', maxZoom: 19, attribution: `${credits} · OSM France` }).addTo(carte);
  });
  fond.addTo(carte);
  return carte;
}

async function dessinerCarte(conteneur, K) {
  const L = await chargerLeaflet();
  const carte = nouvelleCarte(L, conteneur);
  carte.fitBounds(L.latLngBounds(K.ruta), { padding: [24, 24] });

  for (const e of K.etapes) {
    L.marker(e.pos, { icon: icone(L, e.emoji), keyboard: false, title: e.nom })
      .addTo(carte)
      .bindTooltip(e.nom, { direction: 'top', offset: [0, -14] });
  }
  const mobile = L.marker(K.ruta[0], {
    icon: icone(L, K.emoji, 'repere repere-velo'), zIndexOffset: 1000, keyboard: false, interactive: false,
  }).addTo(carte);

  const trazo = { color: '#a3262a', weight: 5, opacity: 0.9, lineCap: 'round', lineJoin: 'round' };
  let enCours = false;
  const animer = async () => {
    if (enCours) return;
    enCours = true;
    carte.eachLayer((couche) => { if (couche instanceof L.Polyline) couche.remove(); });
    await tracer(L, carte, mobile, K.ruta, trazo, 6000);
    enCours = false;
  };

  // El vuelo empieza cuando el mapa se ve bien en pantalla.
  const observateur = new IntersectionObserver((entrees) => {
    if (!entrees.some((e) => e.isIntersecting)) return;
    observateur.disconnect();
    animer();
  }, { threshold: 0.6 });
  observateur.observe(conteneur);
  conteneur.after(h('button', { class: 'bouton-lien', type: 'button', onclick: animer }, '↻ Repetir el vuelo'));
}

// Si la carte ne charge pas (réseau capricieux), un schéma du trajet la remplace.
function carteDeSecours(conteneur, K) {
  const tout = K.ruta;
  const lats = tout.map((p) => p[0]);
  const lngs = tout.map((p) => p[1]);
  const [minLat, maxLat, minLng, maxLng] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
  const W = 320;
  const H = 360;
  const m = 34;
  const xy = ([lat, lng]) => [
    m + ((lng - minLng) / (maxLng - minLng)) * (W - 2 * m),
    m + ((maxLat - lat) / (maxLat - minLat)) * (H - 2 * m),
  ];
  const chemin = (pts) => pts.map((p, i) => `${i ? 'L' : 'M'}${xy(p).map((v) => v.toFixed(1)).join(' ')}`).join(' ');
  const trait = 'fill="none" stroke-linecap="round" stroke-linejoin="round"';
  const reperes = K.etapes.map((e) => {
    const [x, y] = xy(e.pos);
    const aDroite = x < W / 2;
    return `<circle cx="${x}" cy="${y}" r="5" fill="#fff" stroke="#2a1c33" stroke-width="2"/>`
      + `<text x="${aDroite ? x + 9 : x - 9}" y="${y + 4}" text-anchor="${aDroite ? 'start' : 'end'}" `
      + `style="font: 700 13px Alegreya, serif" fill="#2a1c33">${e.nom}</text>`;
  }).join('');
  conteneur.classList.add('carte-secours');
  conteneur.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    <rect width="${W}" height="${H}" fill="#ead9ae"/>
    <path d="${chemin(K.ruta)}" ${trait} stroke="#a3262a" stroke-width="4"/>
    ${reperes}
  </svg>`;
}
