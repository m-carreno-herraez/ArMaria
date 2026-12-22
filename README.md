# ArmarIA

Armario virtual personal. PWA instalable que funciona solo en el móvil, sin backend propio: los datos se guardan en IndexedDB del propio navegador.

Módulos: **Armario**, **Construye tu outfit**, **Outfits guardados** y **Ajustes**.

## Desarrollo

```bash
npm install
npm run dev        # servidor local en http://localhost:5173
npm test           # tests unitarios (Vitest)
npm run e2e        # build con base /ArmarIA/ + smoke test en Chrome (PWA, offline, CSP)
npm run build      # build de producción en dist/ (descarga antes el modelo si falta)
npm run assets     # prepara public/ort y public/models (modelo de quitar fondo)
npm run icons      # regenera los iconos provisionales de public/
```

`npm run e2e` usa el Chrome instalado en el equipo mediante `playwright-core` y no descarga navegadores.

## Despliegue en GitHub Pages

1. En el repositorio: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Cada push a `main` ejecuta [.github/workflows/deploy.yml](.github/workflows/deploy.yml): tests, build y publicación.
3. La URL queda en `https://<usuario>.github.io/<repo>/`.

### Base path

La ruta pública se fija con la variable de entorno `BASE_PATH` al compilar. El workflow usa `/<nombre-del-repo>/`. En local, sin la variable, es `/`. Esta variable no es secreta: solo indica dónde se publica la app.

## Interfaz

Blanco y negro, esquinas cuadradas, líneas de 1 px y la fuente Archivo (variable, licencia OFL en `src/assets/fonts/`), alojada en el propio sitio. Estilos en `src/styles/`: `tokens.css` (variables y tipografía), `components.css` y `screens.css`. No se usan estilos en línea porque la CSP (`style-src 'self'`) los bloquearía. La pantalla de carga usa `src/assets/clouds.png`, generada con `npm run clouds`.

**Armario.** Botón superior con borde discontinuo para hacer una foto (cámara trasera) o elegir de la galería. Rejilla de 3 columnas en orden de subida, sin texto. Filtros por tipo (uno), categoría (varias) y color (máx. 3).

**Etiquetas de cada prenda:** tipo (chaqueta, pantalones, zapatos, camiseta, camisa, abrigo), categoría (casual, cena, business), de 1 a 3 colores de una paleta de 13 y temporada. Al subir, los colores se detectan solos a partir de la máscara de la prenda (distancia en Lab a la paleta; solo cuentan los que ocupan al menos el 12 % de la prenda) y se pueden cambiar antes de subir. Si el modelo de fondo falla, la prenda se sube tal cual con su foto original.

## Datos y copia de seguridad

Todo se guarda en IndexedDB del móvil (base `armaria`, versión 2; las prendas de la versión 1 se convierten solas al abrir, y las copias antiguas al importar): prendas, imágenes como `Blob` (original, base, máscara y mejorada) y outfits. Al guardar la primera prenda se pide almacenamiento persistente para que el navegador no lo borre si falta espacio.

**Ajustes → Copia de seguridad** exporta un archivo `.armaria` con todo el armario. Al importar se puede elegir entre *combinar* (añade y sobrescribe por id) o *reemplazar todo*. El archivo se valida entero antes de escribir nada. Su formato está documentado en [src/db/backup.ts](src/db/backup.ts).

## Quitar el fondo (fase 3)

Al subir una prenda, todo ocurre en el móvil, sin red tras la primera vez:

1. La foto se reduce a 2048 px (se guarda como `original`).
2. **4a**: RMBG-1.4 (ONNX cuantizado, 44 MB) con `onnxruntime-web` en un Web Worker, WASM de un hilo. Produce la máscara.
3. **4b**: se limpia la máscara (se descartan motas y restos sueltos), se recorta a la prenda, se centra en un cuadrado de 1024 px con margen del 8 % y se pone sobre fondo gris claro liso (`#d9d9d9`). Se guardan `base` (JPEG) y `mask` (PNG, misma colocación).

Si este paso falla (modelo sin descargar y sin red, o sin prenda en la foto) la prenda se puede guardar solo con la original, y desde su ficha hay un botón **Quitar fondo** para repetirlo.

**Dónde está el modelo.** La CSP no permite CDNs ni redirecciones de Hugging Face, así que el modelo y el runtime WASM se sirven desde el propio sitio: `scripts/prepare-assets.mjs` los deja en `public/models/` y `public/ort/` (en `.gitignore`) con la revisión y el SHA-256 fijados, y se ejecuta solo en `npm run dev` y `npm run build`. El service worker los guarda en la caché `ml-assets` la primera vez que se usan (unos 60 MB; no se precachean).

**Licencia.** RMBG-1.4 (BRIA AI) es *source-available* para **uso no comercial** ([términos](https://bria.ai/bria-huggingface-model-license-agreement/)). Esta app es de uso personal. Si algún día se usa con fines comerciales hace falta una licencia de BRIA o cambiar de modelo.

**Rendimiento medido** (Chrome de escritorio, WASM de un hilo): ~7–8 s por prenda, incluida la carga del modelo. En un móvil será más lento; no está medido.

## Token de Hugging Face (seguridad)

- El token se introduce en **Ajustes** y se guarda **solo en `localStorage`** del móvil.
- **Nunca** va en el código, en `.env` ni en variables `VITE_*`: Vite incrusta esas variables en el bundle público.
- Usa un **token de grano fino (fine-grained) sin permisos de escritura**. Créalo en <https://huggingface.co/settings/tokens> con los mínimos permisos posibles. El permiso mínimo exacto para llamar al Space se confirmará en la fase 4.
- Si en los logs aparece `Falling back to IP-based quotas`, el token no está llegando al Space: la app lo muestra como error.

## Content-Security-Policy

El build inyecta una CSP en `index.html` (ver [config/csp.ts](config/csp.ts)):

- `script-src 'self' 'wasm-unsafe-eval'`: no se cargan scripts de terceros; `wasm-unsafe-eval` solo permite compilar WebAssembly (no habilita `eval()` de JS).
- `connect-src 'self' https://*.hf.space https://huggingface.co`.

En desarrollo la CSP no se aplica porque bloquearía el HMR de Vite.
