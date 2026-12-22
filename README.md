# ArmarIA

Armario virtual personal. PWA instalable que funciona solo en el móvil, sin backend propio: los datos se guardan en IndexedDB del propio navegador.

Módulos: **Armario**, **Construye tu outfit**, **Outfits guardados** y **Ajustes**.

## Desarrollo

```bash
npm install
npm run dev        # servidor local en http://localhost:5173
npm test           # tests unitarios (Vitest)
npm run e2e        # build con base /ArmarIA/ + smoke test en Chrome (PWA, offline, CSP)
npm run build      # build de producción en dist/
npm run icons      # regenera los iconos provisionales de public/
```

`npm run e2e` usa el Chrome instalado en el equipo mediante `playwright-core` y no descarga navegadores.

## Despliegue en GitHub Pages

1. En el repositorio: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Cada push a `main` ejecuta [.github/workflows/deploy.yml](.github/workflows/deploy.yml): tests, build y publicación.
3. La URL queda en `https://<usuario>.github.io/<repo>/`.

### Base path

La ruta pública se fija con la variable de entorno `BASE_PATH` al compilar. El workflow usa `/<nombre-del-repo>/`. En local, sin la variable, es `/`. Esta variable no es secreta: solo indica dónde se publica la app.

## Datos y copia de seguridad

Todo se guarda en IndexedDB del móvil (base `armaria`): prendas, imágenes como `Blob` (original, base, máscara y mejorada) y outfits. Al guardar la primera prenda se pide almacenamiento persistente para que el navegador no lo borre si falta espacio.

**Ajustes → Copia de seguridad** exporta un archivo `.armaria` con todo el armario. Al importar se puede elegir entre *combinar* (añade y sobrescribe por id) o *reemplazar todo*. El archivo se valida entero antes de escribir nada. Su formato está documentado en [src/db/backup.ts](src/db/backup.ts).

## Token de Hugging Face (seguridad)

- El token se introduce en **Ajustes** y se guarda **solo en `localStorage`** del móvil.
- **Nunca** va en el código, en `.env` ni en variables `VITE_*`: Vite incrusta esas variables en el bundle público.
- Usa un **token de grano fino (fine-grained) sin permisos de escritura**. Créalo en <https://huggingface.co/settings/tokens> con los mínimos permisos posibles. El permiso mínimo exacto para llamar al Space se confirmará en la fase 4.
- Si en los logs aparece `Falling back to IP-based quotas`, el token no está llegando al Space: la app lo muestra como error.

## Content-Security-Policy

El build inyecta una CSP en `index.html` (ver [config/csp.ts](config/csp.ts)):

- `script-src 'self'`: no se cargan scripts de terceros.
- `connect-src 'self' https://*.hf.space https://huggingface.co`.

En desarrollo la CSP no se aplica porque bloquearía el HMR de Vite.
