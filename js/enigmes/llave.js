import { h, aleatoire } from '../utils.js';

const RADIO_LLAVE = 28;

// Objetos ocultos: una habitación a oscuras que se ilumina con la varita. Las coordenadas
// del contenido (escondites y objetos) usan las unidades de la imagen: ancho × alto.
// La habitación empieza apagada: `encender()` la ilumina (tras acertar el hechizo de luz).
export function monter(zone, d, api, { encendida = false } = {}) {
  const { ancho, alto } = d;
  const sitio = aleatoire(d.escondites);
  const enEscena = ({ x, y }) => ({ left: `${(x / ancho) * 100}%`, top: `${(y / alto) * 100}%` });
  const luz = { x: ancho / 2, y: alto / 2 };
  let fini = false;
  let encendida_ = encendida;

  const llave = h('img', {
    class: 'escena-llave', src: d.llave, alt: '', draggable: 'false',
    style: { ...enEscena(sitio), '--giro': `${sitio.giro}deg` },
  });
  const oscuridad = h('div', { class: 'escena-oscuridad' });
  const escena = h('div', {
    class: encendida ? 'escena' : 'escena apagada', tabindex: '0', role: 'application', 'aria-label': d.etiqueta,
    style: { aspectRatio: `${ancho} / ${alto}` },
  }, h('img', { class: 'escena-fondo', src: d.image, alt: '', draggable: 'false' }), llave, oscuridad);

  function iluminar(x, y) {
    luz.x = Math.max(0, Math.min(ancho, x));
    luz.y = Math.max(0, Math.min(alto, y));
    const pos = enEscena(luz);
    oscuridad.style.setProperty('--x', pos.left);
    oscuridad.style.setProperty('--y', pos.top);
  }

  function seguir(e) {
    if (fini || !encendida_) return;
    const r = escena.getBoundingClientRect();
    iluminar(((e.clientX - r.left) / r.width) * ancho, ((e.clientY - r.top) / r.height) * alto);
  }

  function tocar() {
    if (fini || !encendida_) return;
    const cerca = (o, radio) => Math.hypot(o.x - luz.x, o.y - luz.y) <= radio;
    if (cerca(sitio, RADIO_LLAVE)) return encontrar();
    const objeto = d.objetos.find((o) => cerca(o, o.radio));
    api.son.clic();
    api.info(objeto ? objeto.texte : d.nada);
  }

  function encontrar() {
    fini = true;
    escena.classList.add('encontrada');
    api.info(d.encontrada);
    setTimeout(() => api.reussite(), 1300);
  }

  escena.addEventListener('pointermove', seguir);
  escena.addEventListener('pointerdown', seguir);
  escena.addEventListener('click', (e) => {
    seguir(e);
    tocar();
  });
  escena.addEventListener('keydown', (e) => {
    if (!encendida_) return;
    const paso = { ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16] }[e.key];
    if (paso) iluminar(luz.x + paso[0], luz.y + paso[1]);
    else if (e.key === 'Enter' || e.key === ' ') tocar();
    else return;
    e.preventDefault();
  });

  iluminar(luz.x, luz.y);
  zone.append(escena);

  return {
    encender() {
      encendida_ = true;
      escena.classList.remove('apagada');
    },
  };
}

