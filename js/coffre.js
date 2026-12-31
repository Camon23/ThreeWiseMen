// Cifrado de la prueba final y del regalo. Lo usan el juego (para abrir) y outils/encoder.mjs (para cerrar),
// así la contraseña nunca aparece en el código publicado.

const ITERACIONES = 300000;

const aBytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
const aB64 = (bytes) => btoa(Array.from(new Uint8Array(bytes), (b) => String.fromCharCode(b)).join(''));

// Da igual escribirla en minúsculas o con espacios en lugar de guiones bajos.
export const normalizarClave = (texto) => String(texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '');

async function derivar(clave, sal) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(normalizarClave(clave)), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: ITERACIONES },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function cifrar(objeto, clave) {
  const sal = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const datos = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await derivar(clave, sal),
    new TextEncoder().encode(JSON.stringify(objeto)));
  return { sal: aB64(sal), iv: aB64(iv), datos: aB64(datos) };
}

// Devuelve null si la contraseña no es correcta.
export async function descifrar({ sal, iv, datos }, clave) {
  const llave = await derivar(clave, aBytes(sal));
  try {
    const claro = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: aBytes(iv) }, llave, aBytes(datos));
    return JSON.parse(new TextDecoder().decode(claro));
  } catch {
    return null;
  }
}
