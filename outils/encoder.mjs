#!/usr/bin/env node
// Genera js/contenu.js a partir de contenu.source.json. Los textos van en base64 (para que no se lean a simple
// vista) y la prueba final y el regalo, además, cifrados con la contraseña de coffre.motDePasse.
// Con --decode <contraseña> hace lo contrario: recrea contenu.source.json desde js/contenu.js.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cifrar, descifrar } from '../js/coffre.js';

const racine = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = join(racine, 'contenu.source.json');
const cible = join(racine, 'js', 'contenu.js');

const k = process.argv.indexOf('--decode');
if (k > 0) {
  const motDePasse = process.argv[k + 1];
  const b64 = readFileSync(cible, 'utf8').match(/"([A-Za-z0-9+/=]+)"/)[1];
  const contenu = JSON.parse(Buffer.from(b64, 'base64').toString('utf8'));
  const { cifrado, ...coffre } = contenu.coffre;
  const secreto = motDePasse && await descifrar(cifrado, motDePasse);
  if (!secreto) {
    console.error('Contraseña ausente o incorrecta. Uso: node outils/encoder.mjs --decode <contraseña>');
    process.exit(1);
  }
  writeFileSync(source, `${JSON.stringify({ ...contenu, coffre: { motDePasse, ...coffre }, ...secreto }, null, 2)}\n`);
  console.log('contenu.source.json recreado.');
} else {
  const { voyage, revelation, ...contenu } = JSON.parse(readFileSync(source, 'utf8'));
  const { motDePasse, ...coffre } = contenu.coffre;
  if (!motDePasse) throw new Error('Falta coffre.motDePasse en contenu.source.json');
  // Las entradas se leen del archivo indicado y viajan cifradas dentro de revelation.
  if (revelation.entradas?.fichier) {
    const { nom, fichier } = revelation.entradas;
    revelation.entradas = { nom, base64: readFileSync(fichier).toString('base64') };
  }
  contenu.coffre = { ...coffre, cifrado: await cifrar({ voyage, revelation }, motDePasse) };
  const b64 = Buffer.from(JSON.stringify(contenu), 'utf8').toString('base64');
  writeFileSync(cible, `// Generado por outils/encoder.mjs a partir de contenu.source.json.\nexport default "${b64}";\n`);
  console.log(`js/contenu.js generado (${b64.length} caracteres).`);
}
