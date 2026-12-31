# Los Siete Candados 🪄

Pequeño juego web (HTML, CSS y JS, sin compilación) inspirado en el mundo de Harry Potter, para entregar un regalo de Reyes. Proyecto personal de fans, sin relación oficial con la saga.

1. **Bienvenida**.
2. **La llave**: una habitación a oscuras en la que hay que encontrar una llave con la luz de la varita.
3. **Puerta**: una pregunta con intentos ilimitados.
4. **Siete candados**: siete pruebas con pistas, que nunca dan la solución.
5. **La última puerta**: cuenta atrás y contraseña, que se entrega en persona.
6. **Prueba final y carta con el regalo**.

## Probar en local

Hace falta un servidor local, porque el juego usa módulos de JavaScript. Con Node:

```sh
npx http-server -p 8000 -c-1
# abre http://localhost:8000
```

O con Python: `python -m http.server 8000`.

- `?test`: muestra un botón «⏭ Saltar» en cada prueba para avanzar rápido. La contraseña no se puede saltar.
- `?reset`: borra el progreso guardado en ese navegador.

## Editar los textos

El contenido va codificado en `js/contenu.js` para que no se lea a simple vista. La prueba final (`voyage`) y el regalo (`revelation`) van además cifrados con la contraseña de `coffre.motDePasse`, que no se publica. El resto **no** está cifrado, y tampoco lo están los archivos de `img/`.

1. `node outils/encoder.mjs --decode <contraseña>` recrea `contenu.source.json` (este archivo no se sube al repo).
2. Edita `contenu.source.json`. Los textos por completar llevan la marca `[PENDIENTE]`.
3. `node outils/encoder.mjs` regenera `js/contenu.js`.

La fecha de la cuenta atrás está en `coffre.fecha`. Es solo informativa: la contraseña funciona también antes.

Tipos de prueba (`type`): `question`, `rebus` (jeroglífico), `anagramme`, `motus` (palabra secreta), `morse` y `taquin` (puzle deslizante). La frase que aparece al superar cada prueba está en `indice.texte`.

## Imagen de vista previa

`img/apercu.png` (1200×630) es una captura de `outils/apercu.html`.
