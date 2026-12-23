// E2E en Chrome real, en tamaño móvil, contra `vite preview` con el base path de GitHub Pages.
// Uso: npm run e2e
//   E2E_SHOTS=<carpeta>  guarda capturas de las pantallas para revisarlas
//   E2E_DUMP=<carpeta>   guarda original/base/mask de la primera prenda
import { chromium } from 'playwright-core'
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'

const BASE = '/ArmarIA/'
const PORT = 4179
const URL = `http://localhost:${PORT}${BASE}`
const SHOTS = process.env.E2E_SHOTS
if (SHOTS) mkdirSync(SHOTS, { recursive: true })

const env = { ...process.env, BASE_PATH: 'ArmarIA' }
const build = spawnSync('npx vite build', { env, shell: true, stdio: 'inherit' })
if (build.status !== 0) process.exit(1)

const preview = spawn(`npx vite preview --port ${PORT} --strictPort`, { env, shell: true, stdio: 'ignore' })
async function waitForServer(url, ms = 30000) {
  const end = Date.now() + ms
  while (Date.now() < end) {
    try {
      if ((await fetch(url)).ok) return
    } catch {}
    await new Promise((r) => setTimeout(r, 300))
  }
  throw new Error('vite preview no arrancó')
}
await waitForServer(URL)

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const failures = []
const check = (cond, msg) => (cond ? console.log(`  ✓ ${msg}`) : (failures.push(msg), console.log(`  ✗ ${msg}`)))
const MOBILE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
const shot = async (page, name, opts = {}) => SHOTS && (await page.screenshot({ path: `${SHOTS}/${name}.png`, ...opts }))
const pressed = async (page, name) => (await page.getByRole('button', { name, exact: true }).getAttribute('aria-pressed')) === 'true'
const SPLASH_GONE = { state: 'detached', timeout: 15000 }

/** Camiseta roja con rayas sutiles sobre un fondo degradado, desplazada para comprobar el centrado. */
async function makeShirtJpeg(page) {
  return page.evaluate(async () => {
    const c = document.createElement('canvas')
    c.width = 3000
    c.height = 2000
    const ctx = c.getContext('2d')
    const g = ctx.createLinearGradient(0, 0, 3000, 2000)
    g.addColorStop(0, '#e9e2d0')
    g.addColorStop(1, '#b9c4c9')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 3000, 2000)
    ctx.fillStyle = '#b3261e'
    ctx.beginPath()
    const P = [[1500,420],[1750,470],[2150,640],[2000,900],[1850,830],[1850,1650],[1050,1650],[1050,830],[900,900],[750,640],[1150,470]]
    P.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = 'rgba(0,0,0,0.12)'
    ctx.lineWidth = 6
    for (let y = 520; y < 1650; y += 40) {
      ctx.beginPath()
      ctx.moveTo(1060, y)
      ctx.lineTo(1840, y + 8)
      ctx.stroke()
    }
    ctx.fillStyle = '#e9e2d0'
    ctx.beginPath()
    ctx.ellipse(1500, 440, 130, 70, 0, 0, Math.PI)
    ctx.fill()
    const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9))
    return [...new Uint8Array(await b.arrayBuffer())]
  })
}

/** Ayudante para leer IndexedDB desde la página. Se inyecta con addInitScript porque la CSP prohíbe eval/new Function. */
const dbHelper = () => {
  window.__db = async (fn) => {
    const db = await new Promise((r, j) => {
      const q = indexedDB.open('armaria')
      q.onsuccess = () => r(q.result)
      q.onerror = j
    })
    const get = (store, key) => new Promise((r) => { const q = db.transaction(store).objectStore(store).get(key); q.onsuccess = () => r(q.result) })
    const all = (store) => new Promise((r) => { const q = db.transaction(store).objectStore(store).getAll(); q.onsuccess = () => r(q.result) })
    try {
      return await fn({ get, all })
    } finally {
      db.close()
    }
  }
}

/** Sube una prenda por la galería, responde si se alisa y espera a que la revisión se abra sola. `whileProcessing` corre mientras se procesa. */
async function pickFromGallery(page, jpeg, whileProcessing, smooth = false) {
  await page.getByRole('button', { name: 'Añadir prenda' }).click()
  await page.getByRole('dialog', { name: 'Añadir prenda' }).waitFor()
  await page.locator('input[type=file]:not([capture])').setInputFiles({ name: 'prenda.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpeg) })
  // al elegir la foto, ANTES de procesar nada, pregunta si se alisa
  await page.getByText('¿Alisar la prenda?').waitFor()
  if (whileProcessing) check((await page.getByRole('status', { name: /^Procesando/ }).count()) === 0, 'al preguntar si alisar todavía no se ha empezado a procesar')
  await page.getByRole('button', { name: smooth ? 'Alisar y quitar fondo' : 'Solo quitar fondo', exact: true }).click()
  if (whileProcessing) await whileProcessing()
  await page.getByRole('dialog', { name: 'Nueva prenda' }).waitFor({ timeout: 180000 })
}

try {
  const context = await browser.newContext(MOBILE)
  await context.addInitScript(dbHelper)
  const page = await context.newPage()
  const problems = []
  page.on('console', (m) => /Content.Security.Policy|Refused to/i.test(m.text()) && problems.push(m.text()))
  page.on('pageerror', (e) => problems.push(String(e)))
  page.on('dialog', (d) => d.accept())

  // ---------- PWA, carga y navegación ----------
  console.log('PWA y navegación')
  await page.goto(URL)
  await page.locator('.splash').waitFor({ state: 'visible' })
  await page.waitForTimeout(700)
  await shot(page, '01-splash')
  check(await page.locator('.splash__sky').isVisible(), 'pantalla de carga con fondo de nubes')
  await page.locator('.splash').waitFor(SPLASH_GONE)
  check(true, 'la pantalla de carga desaparece sola')
  await page.getByRole('button', { name: 'Añadir prenda' }).waitFor()

  const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope)
  check(scope === URL, `service worker activo con scope ${scope}`)
  const manifest = await page.evaluate(async () => (await fetch(document.querySelector('link[rel=manifest]').href)).json())
  check(manifest.start_url === BASE && manifest.scope === BASE, 'manifest con start_url/scope correctos')
  check(manifest.icons.some((i) => i.sizes === '512x512') && manifest.icons.some((i) => i.sizes === '192x192'), 'manifest con iconos 192 y 512')

  const fonts = await page.evaluate(async () => { await document.fonts.ready; return document.fonts.check("12px 'Archivo Variable'") })
  check(fonts, 'la fuente Archivo se carga desde el propio sitio')
  const radii = await page.evaluate(() => [...document.querySelectorAll('button, a, input, li, div')].filter((e) => parseFloat(getComputedStyle(e).borderTopLeftRadius) > 0).length)
  check(radii === 0, 'ningún elemento tiene esquinas redondeadas')

  await shot(page, '02-armario-vacio')
  const tabs = page.getByRole('navigation', { name: 'Principal' })
  const tabBox = await tabs.boundingBox()
  check(tabBox && Math.abs(tabBox.y + tabBox.height - 844) < 2, 'el menú de módulos está abajo')
  await tabs.getByRole('link', { name: 'Construye tu outfit' }).click()
  await page.getByRole('heading', { level: 1, name: 'Construye tu outfit' }).waitFor()
  await shot(page, '03-outfit')
  await tabs.getByRole('link', { name: 'Outfits guardados' }).click()
  await page.getByRole('heading', { level: 1, name: 'Outfits guardados' }).waitFor()
  await page.getByRole('banner').getByRole('link', { name: 'Ajustes' }).click()
  await page.getByRole('heading', { level: 1, name: 'Ajustes' }).waitFor()
  await shot(page, '04-ajustes')
  check(page.url().endsWith('#/ajustes'), 'navegación por hash entre módulos y Ajustes')
  await page.goto(URL + '#/armario')

  await page.reload()
  await context.setOffline(true)
  await page.reload()
  await page.getByRole('button', { name: 'Añadir prenda' }).waitFor({ timeout: 20000 })
  check(true, 'la app carga sin conexión tras la primera visita')
  await context.setOffline(false)

  const blocked = await page.evaluate(async () => { try { await fetch('https://example.com/'); return false } catch { return true } })
  check(blocked, 'la CSP bloquea conexiones a dominios no permitidos')

  // ---------- Alta de prenda: cámara/galería, fondo, colores, etiquetas ----------
  console.log('Alta de prenda')
  const jpeg = await makeShirtJpeg(page)
  await page.getByRole('button', { name: 'Añadir prenda' }).click()
  const sheet = page.getByRole('dialog', { name: 'Añadir prenda' })
  await sheet.waitFor()
  await shot(page, '05-elegir-origen')
  check((await sheet.getByText('Hacer foto').count()) === 1 && (await sheet.getByText('Elegir de la galería').count()) === 1, 'ofrece hacer foto o elegir de la galería')
  check((await page.locator('input[type=file][capture=environment]').count()) === 1, 'la opción de hacer foto abre la cámara trasera')
  check((await sheet.getByRole('button', { name: 'Cancelar' }).count()) === 0, 'la hoja de añadir no tiene botón Cancelar')
  await page.mouse.click(195, 150) // fuera de la hoja
  await sheet.waitFor({ state: 'detached' })
  check(true, 'tocar fuera de la hoja la cierra')

  const t0 = Date.now()
  await pickFromGallery(page, jpeg, async () => {
    const cell = page.getByRole('status', { name: /^Procesando/ })
    await cell.waitFor()
    check((await cell.textContent()).trim() === 'Procesando', 'mientras se procesa, un hueco en la rejilla con la etiqueta "Procesando"')
    check(await page.getByRole('dialog', { name: 'Añadir prenda' }).count() === 0, 'la hoja de añadir se cierra al responder')
    check((await cell.locator('img').count()) === 1 && (await cell.locator('img').evaluate((i) => i.complete && i.naturalWidth > 0)), 'el hueco muestra la foto subida')
    check(await cell.evaluate((el) => getComputedStyle(el, '::after').backgroundColor !== 'rgba(0, 0, 0, 0)'), 'la foto lleva un velo gris encima')
    const opacities = new Set()
    for (let i = 0; i < 8; i++) {
      opacities.add(await cell.locator('.cell__tag').evaluate((el) => getComputedStyle(el).opacity))
      await page.waitForTimeout(150)
    }
    check(opacities.size > 1, 'la etiqueta "Procesando" tiene opacidad intermitente')
    await shot(page, '05b-procesando')
    // la app sigue usable mientras tanto: abrir y cerrar los filtros, cambiar de módulo y volver
    await page.getByRole('button', { name: /^Filtrar/ }).click()
    check(await page.locator('#filter-panel').isVisible(), 'durante el procesado se puede usar el resto de la app (filtros)')
    await page.getByRole('button', { name: /^Filtrar/ }).click()
    await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Outfits guardados' }).click()
    await page.getByRole('heading', { level: 1, name: 'Outfits guardados' }).waitFor()
    check(true, 'durante el procesado se puede cambiar de módulo')
  }, true)
  console.log(`  · foto → revisión (quitar fondo + colores): ${((Date.now() - t0) / 1000).toFixed(1)} s (primera vez, carga el modelo)`)
  check(page.url().endsWith('#/guardados'), 'la revisión se abre sola aunque estés en otro módulo')
  await shot(page, '06-revision', { fullPage: false })

  check(await pressed(page, 'Rojo'), 'detecta el color de la prenda (Rojo)')
  const colorsOn = []
  for (const n of ['Negro', 'Blanco', 'Gris', 'Beige', 'Marrón', 'Rojo', 'Naranja', 'Amarillo', 'Verde', 'Azul', 'Marino', 'Morado', 'Rosa']) if (await pressed(page, n)) colorsOn.push(n)
  check(colorsOn.join() === 'Rojo', `solo un color preseleccionado, no tres (${colorsOn.join()})`)
  check((await page.getByText('Colores detectados').count()) === 0, 'sin frase de "colores detectados"')
  check((await page.getByText('Acabado').count()) === 0, 'la revisión ya no pregunta por alisar (se decide al elegir la foto)')
  const upload = page.getByRole('button', { name: 'Subir prenda' })
  check(await upload.isDisabled(), 'no se puede subir sin elegir el tipo de prenda')
  check(await page.getByText('Elige el tipo de prenda').isVisible(), 'dice qué falta')

  // tipo: solo uno
  await page.getByRole('button', { name: 'Camiseta', exact: true }).click()
  await page.getByRole('button', { name: 'Camisa', exact: true }).click()
  check((await pressed(page, 'Camisa')) && !(await pressed(page, 'Camiseta')), 'tipo de prenda: solo se puede elegir uno')
  await page.getByRole('button', { name: 'Jersey', exact: true }).click()
  check((await pressed(page, 'Jersey')) && !(await pressed(page, 'Camisa')), 'tipo de prenda: existe Jersey')
  await page.getByRole('button', { name: 'Camiseta', exact: true }).click()
  // categoría: varias
  await page.getByRole('button', { name: 'Casual', exact: true }).click()
  await page.getByRole('button', { name: 'Business', exact: true }).click()
  check((await pressed(page, 'Casual')) && (await pressed(page, 'Business')), 'categoría: se pueden elegir varias')
  await page.getByRole('button', { name: 'Business', exact: true }).click()
  // color: máximo 3
  const reviewDialog = page.getByRole('dialog', { name: 'Nueva prenda' })
  check((await reviewDialog.getByText('máx. 3').count()) === 0, 'el "máx. 3" no aparece con menos de 3 colores')
  await page.getByRole('button', { name: 'Negro', exact: true }).click()
  await page.getByRole('button', { name: 'Blanco', exact: true }).click()
  check(await page.getByRole('button', { name: 'Azul', exact: true }).isDisabled(), 'color: con tres elegidos, el resto se desactiva')
  check((await reviewDialog.getByText('máx. 3').count()) === 1, 'el "máx. 3" aparece al elegir 3 colores')
  await page.getByRole('button', { name: 'Negro', exact: true }).click()
  await page.getByRole('button', { name: 'Blanco', exact: true }).click()
  check(!(await page.getByRole('button', { name: 'Azul', exact: true }).isDisabled()), 'color: al quitar uno se puede volver a elegir')
  check((await reviewDialog.getByText('máx. 3').count()) === 0, 'el "máx. 3" desaparece al quitar uno')
  await page.getByRole('button', { name: 'Invierno', exact: true }).click()
  await shot(page, '07-revision-etiquetas')

  const ub = await upload.boundingBox()
  check(ub.x >= 8 && ub.x + ub.width <= 390 - 8, `el botón de subir cabe en la pantalla (x ${ub.x.toFixed(0)}–${(ub.x + ub.width).toFixed(0)} de 390)`)
  check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'sin desbordamiento horizontal en la revisión')
  const title = await page.getByRole('dialog', { name: 'Nueva prenda' }).locator('.review__bar .label').nth(1).boundingBox()
  check(Math.abs(title.x + title.width / 2 - 195) < 3, 'el título de la barra está centrado')
  const cancel = await page.getByRole('dialog', { name: 'Nueva prenda' }).getByRole('button', { name: 'Cancelar' }).boundingBox()
  check(cancel.x < 20, `Cancelar está pegado al margen izquierdo (x ${cancel.x.toFixed(0)})`)
  check(!(await upload.isDisabled()), 'con tipo y color elegidos ya se puede subir')
  await upload.click()
  await page.getByRole('dialog', { name: 'Nueva prenda' }).waitFor({ state: 'detached' })
  await page.goto(URL + '#/armario') // la revisión se abrió estando en otro módulo; volvemos al armario
  const grid = page.getByRole('list', { name: 'Prendas' })
  await grid.getByRole('listitem').first().waitFor()
  check((await grid.getByRole('listitem').count()) === 1, 'la prenda aparece en la rejilla')
  check((await grid.textContent()).trim() === '', 'la rejilla no muestra texto bajo las prendas')
  const cols = await grid.evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length)
  check(cols === 3, 'rejilla de 3 columnas')
  await shot(page, '08-armario-con-prenda')

  const stored = await page.evaluate(async () => window.__db(async ({ get, all }) => {
    const [g] = await all('garments')
    const analyse = async (kind) => {
      const rec = await get('images', [g.id, kind])
      const bmp = await createImageBitmap(rec.blob)
      const c = new OffscreenCanvas(bmp.width, bmp.height)
      const ctx = c.getContext('2d')
      ctx.drawImage(bmp, 0, 0)
      return { type: rec.blob.type, w: bmp.width, h: bmp.height, px: ctx.getImageData(0, 0, bmp.width, bmp.height).data }
    }
    const base = await analyse('base')
    const mask = await analyse('mask')
    const original = await analyse('original')
    const at = (a, x, y) => [...a.px.slice((y * a.w + x) * 4, (y * a.w + x) * 4 + 3)]
    const bounds = (a, test) => {
      let x0 = a.w, y0 = a.h, x1 = -1, y1 = -1
      for (let y = 0; y < a.h; y += 2) for (let x = 0; x < a.w; x += 2) {
        const i = (y * a.w + x) * 4
        if (test(a.px[i], a.px[i + 1], a.px[i + 2])) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y) }
      }
      return { x0, y0, x1, y1 }
    }
    return {
      g,
      original: { type: original.type, w: original.w, h: original.h },
      base: { type: base.type, w: base.w, h: base.h, corners: [at(base, 2, 2), at(base, base.w - 3, 2), at(base, 2, base.h - 3), at(base, base.w - 3, base.h - 3)], center: at(base, base.w / 2, base.h / 2), box: bounds(base, (r, g2, b) => Math.abs(r - 217) + Math.abs(g2 - 217) + Math.abs(b - 217) > 40) },
      mask: { type: mask.type, w: mask.w, corner: at(mask, 2, 2), center: at(mask, mask.w / 2, mask.h / 2), box: bounds(mask, (r) => r > 128) },
    }
  }))
  const garmentId = stored.g.id
  check(stored.g.category === 'tshirt' && stored.g.occasions.join() === 'casual' && stored.g.seasons.join() === 'winter' && stored.g.colors.join() === 'red', `etiquetas guardadas ${JSON.stringify([stored.g.category, stored.g.occasions, stored.g.seasons, stored.g.colors])}`)
  check(stored.g.images.original && stored.g.images.base && stored.g.images.mask && stored.g.enhance === 'pending' && typeof stored.g.createdAt === 'number', 'guarda original, base y máscara, con fecha y alisado pendiente (se eligió alisar)')
  check(stored.original.type === 'image/jpeg' && stored.original.w === 2048 && stored.original.h === 1365, `original reducida a 2048 px (${stored.original.w}x${stored.original.h})`)
  check(stored.base.type === 'image/jpeg' && stored.base.w === 1024 && stored.base.h === 1024, 'base cuadrada 1024x1024')
  check(stored.base.corners.every((c) => c.every((v) => Math.abs(v - 217) <= 3)), 'fondo liso gris claro en las esquinas')
  check(stored.base.center[0] > 120 && stored.base.center[1] < 90, `el centro es la prenda roja ${JSON.stringify(stored.base.center)}`)
  const { box } = stored.base
  const cx = (box.x0 + box.x1) / 2, cy = (box.y0 + box.y1) / 2
  check(Math.abs(cx - 512) < 40 && Math.abs(cy - 512) < 40, `prenda centrada (${cx.toFixed(0)},${cy.toFixed(0)})`)
  check(Math.max(box.x1 - box.x0, box.y1 - box.y0) > 1024 * 0.7, 'la prenda ocupa la mayor parte del cuadro')
  const mb = stored.mask.box
  check(stored.mask.type === 'image/png' && stored.mask.corner[0] < 10 && stored.mask.center[0] > 245 && Math.abs(mb.x0 - box.x0) < 24 && Math.abs(mb.y1 - box.y1) < 24, 'máscara PNG coherente con la prenda')
  if (process.env.E2E_DUMP) {
    const files = await page.evaluate(async () => window.__db(async ({ get, all }) => {
      const [g] = await all('garments')
      const out = {}
      for (const k of ['original', 'base', 'mask']) out[k] = [...new Uint8Array(await (await get('images', [g.id, k])).blob.arrayBuffer())]
      return out
    }))
    writeFileSync(`${process.env.E2E_DUMP}/original.jpg`, Buffer.from(files.original))
    writeFileSync(`${process.env.E2E_DUMP}/base.jpg`, Buffer.from(files.base))
    writeFileSync(`${process.env.E2E_DUMP}/mask.png`, Buffer.from(files.mask))
  }
  const cached = await page.evaluate(async () => (await (await caches.open('ml-assets')).keys()).map((r) => new URL(r.url).pathname))
  check(cached.some((u) => u.endsWith('model_quantized.onnx')) && cached.some((u) => u.endsWith('.wasm')), 'modelo y WASM en la caché del service worker')

  // ---------- Filtros ----------
  console.log('Filtros')
  // El tipo de prenda es un índice con contador; solo aparecen los tipos que hay
  const index = page.getByRole('group', { name: 'Tipo de prenda' })
  check((await index.getByRole('button').allTextContents()).join('|') === 'Todo1|Camisetas1', `índice de tipos con contador (${(await index.getByRole('button').allTextContents()).join('|')})`)
  check((await page.getByRole('button', { name: 'Limpiar' }).count()) === 0, 'sin filtros no aparece Limpiar')
  await index.getByRole('button', { name: /^Camisetas/ }).click()
  check((await grid.getByRole('listitem').count()) === 1 && (await index.getByRole('button', { name: /^Camisetas/ }).getAttribute('aria-pressed')) === 'true', 'filtrar por tipo desde el índice')
  await page.getByRole('button', { name: /^Filtrar/ }).click()
  await shot(page, '09-filtros')
  await page.getByRole('button', { name: 'Cena', exact: true }).click()
  await page.getByText('Ninguna prenda coincide con los filtros.').waitFor()
  await page.getByRole('button', { name: 'Casual', exact: true }).click()
  await page.getByRole('button', { name: 'Cena', exact: true }).click()
  check((await grid.getByRole('listitem').count()) === 1, 'categorías: basta con coincidir en una')
  await page.getByRole('button', { name: 'Azul', exact: true }).click()
  await page.getByText('Ninguna prenda coincide con los filtros.').waitFor()
  await page.getByRole('button', { name: 'Rojo', exact: true }).click()
  check((await grid.getByRole('listitem').count()) === 1, 'filtrar por color')
  check((await page.getByRole('button', { name: /^Filtrar/ }).textContent()) === 'Filtrar (3)', 'Filtrar cuenta los filtros del panel (Casual, Azul y Rojo)')
  await page.getByRole('button', { name: 'Limpiar' }).click()
  check(
    (await grid.getByRole('listitem').count()) === 1 && (await index.getByRole('button', { name: /^Todo/ }).getAttribute('aria-pressed')) === 'true' && !(await pressed(page, 'Rojo')),
    'Limpiar quita tipo, categoría y color',
  )
  check((await page.getByRole('button', { name: 'Limpiar' }).count()) === 0, 'Limpiar desaparece al no haber filtros')
  await page.getByRole('button', { name: /^Filtrar/ }).click()
  // Densidad de la rejilla: 2, 3 o 4 columnas, y se recuerda
  await page.getByRole('button', { name: '2 columnas' }).click()
  check(await grid.evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length === 2), 'rejilla a 2 columnas')
  await page.reload()
  await page.locator('.splash').waitFor(SPLASH_GONE)
  await grid.getByRole('listitem').first().waitFor()
  check(await grid.evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length === 2), 'la densidad elegida se recuerda')
  await page.getByRole('button', { name: '3 columnas' }).click()
  const cutout = await grid.locator('.cutout img').first().evaluate((i) => getComputedStyle(i).maskImage)
  check(cutout.startsWith('url("blob:'), `la prenda se ve recortada con su máscara (${cutout.slice(0, 20)})`)

  // ---------- Ficha, edición, copia de seguridad ----------
  console.log('Ficha y copia de seguridad')
  await grid.getByRole('link').first().click()
  await page.getByRole('heading', { level: 1, name: 'Camiseta' }).waitFor()
  const tags = page.locator('dl.facts')
  const tagText = await tags.textContent()
  check(['Color', 'Rojo', 'Categoría', 'Casual', 'Temporada', 'Invierno'].every((t) => tagText.includes(t)), `la ficha muestra las etiquetas en filas (${tagText})`)
  check((await page.locator('.layer-bar').textContent()).trim() === '‹ Armario', 'la barra de la ficha solo lleva el botón de volver')
  await shot(page, '10-ficha')
  await page.getByRole('button', { name: 'Editar' }).click()
  await page.getByRole('button', { name: 'Cena', exact: true }).click()
  await page.getByRole('button', { name: 'Guardar', exact: true }).click()
  await page.getByRole('button', { name: 'Editar' }).waitFor()
  check((await tags.textContent()).includes('Cena'), 'edición guardada')

  await page.goto(URL + '#/ajustes')
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportar copia' }).click()])
  const backupPath = await download.path()
  check(download.suggestedFilename().endsWith('.armaria'), 'exporta copia .armaria')
  await page.goto(URL + '#/armario/' + garmentId)
  await page.getByRole('button', { name: 'Borrar' }).click()
  await page.getByText(/Aún no hay prendas/).waitFor()
  check(true, 'borra la prenda')
  await page.goto(URL + '#/ajustes')
  await page.getByLabel('Archivo').setInputFiles(backupPath)
  const imported = page.getByRole('status').filter({ hasText: 'Importado' })
  await imported.waitFor({ timeout: 60000 })
  check((await imported.textContent()).includes('1 prendas, 3 imágenes'), 'importa la copia')
  await page.goto(URL + '#/armario')
  check((await grid.getByRole('listitem').count()) === 1, 'la prenda restaurada vuelve a la rejilla')

  // ---------- Sin conexión ----------
  console.log('Sin conexión')
  await page.reload()
  await page.getByRole('button', { name: 'Añadir prenda' }).waitFor({ timeout: 20000 })
  await context.setOffline(true)
  const t1 = Date.now()
  await pickFromGallery(page, jpeg)
  console.log(`  · segunda subida sin red: ${((Date.now() - t1) / 1000).toFixed(1)} s`)
  check(await pressed(page, 'Rojo'), 'quitar fondo y detectar colores funciona sin conexión')
  await page.getByRole('button', { name: 'Pantalones', exact: true }).click()
  await page.getByRole('button', { name: 'Subir prenda' }).click()
  await page.getByRole('dialog', { name: 'Nueva prenda' }).waitFor({ state: 'detached' })
  check((await grid.getByRole('listitem').count()) === 2, 'se sube sin conexión')
  const skipped = await page.evaluate(async () => window.__db(async ({ all }) => (await all('garments')).map((g) => g.enhance)))
  check(skipped.includes('skipped'), `sin elegir alisar, la prenda queda como "skipped" (${skipped})`)
  await context.setOffline(false)

  const unexpected = problems.filter((e) => !e.includes('example.com'))
  check(unexpected.length === 0, `sin errores de página ni violaciones de CSP ${unexpected.join(' | ')}`)

  // ---------- Si falla el modelo, la prenda se sube tal cual ----------
  console.log('Fallo del modelo')
  const ctx2 = await browser.newContext({ ...MOBILE, serviceWorkers: 'block' })
  await ctx2.addInitScript(dbHelper)
  const p2 = await ctx2.newPage()
  p2.on('dialog', (d) => d.accept())
  await p2.route('**/models/**', (r) => r.abort())
  await p2.goto(URL)
  await p2.locator('.splash').waitFor(SPLASH_GONE)
  await pickFromGallery(p2, jpeg)
  check(await p2.getByText('No se ha podido quitar el fondo. La prenda se subirá tal cual.').isVisible(), 'avisa de que se sube sin quitar el fondo')
  check((await p2.getByText('Colores detectados').count()) === 0, 'sin fondo quitado no inventa colores')
  await shot(p2, '11-sin-modelo')
  await p2.getByRole('button', { name: 'Chaqueta', exact: true }).click()
  await p2.getByRole('button', { name: 'Negro', exact: true }).click()
  await p2.getByRole('button', { name: 'Subir prenda' }).click()
  await p2.getByRole('dialog', { name: 'Nueva prenda' }).waitFor({ state: 'detached' })
  const fallback = await p2.evaluate(async () => window.__db(async ({ all }) => (await all('garments'))[0]))
  check(fallback.images.original && !fallback.images.base && !fallback.images.mask, 'se guarda solo la foto original')
  await p2.getByRole('list', { name: 'Prendas' }).getByRole('link').first().click()
  await p2.getByRole('button', { name: 'Quitar fondo' }).waitFor()
  check(true, 'la ficha ofrece quitar el fondo más adelante')
  await ctx2.close()

  // ---------- Outfits: sugerencias, crea el tuyo y guardados ----------
  console.log('Outfits')
  const ctx3 = await browser.newContext({ ...MOBILE, serviceWorkers: 'block' })
  const p3 = await ctx3.newPage()
  const p3errors = []
  p3.on('pageerror', (e) => p3errors.push(String(e)))
  p3.on('dialog', (d) => d.accept())
  await p3.goto(URL)
  await p3.locator('.splash').waitFor(SPLASH_GONE)
  // Armario sembrado directamente en IndexedDB (prendas de colores lisos) para no depender del modelo
  await p3.evaluate(async () => {
    const items = [
      ['camiseta-blanca', 'tshirt', 'white', '#f4f4f2', ['casual'], []],
      ['jersey-verde', 'sweater', 'green', '#3f7d44', ['casual'], ['winter']],
      ['vaquero', 'trousers', 'blue', '#2f62b5', ['casual'], []],
      ['pantalon-gris', 'trousers', 'grey', '#8c8c8c', ['casual'], []],
      ['mocasines', 'shoes', 'brown', '#6b4528', ['casual'], []],
      ['botas-negras', 'shoes', 'black', '#111111', ['casual'], []],
      ['bailarinas-rojas', 'shoes', 'red', '#b3261e', ['casual'], []],
      ['abrigo-camel', 'coat', 'beige', '#d8c4a0', ['casual'], ['autumn', 'winter']],
    ]
    const db = await new Promise((r, j) => { const q = indexedDB.open('armaria'); q.onsuccess = () => r(q.result); q.onerror = j })
    const blobs = []
    for (const [, , , hex] of items) {
      const c = new OffscreenCanvas(256, 256)
      const x = c.getContext('2d')
      x.fillStyle = '#d9d9d9'; x.fillRect(0, 0, 256, 256)
      x.fillStyle = hex; x.fillRect(48, 32, 160, 192)
      blobs.push(await c.convertToBlob({ type: 'image/jpeg' }))
    }
    const tx = db.transaction(['garments', 'images'], 'readwrite')
    items.forEach(([id, category, color, , occasions, seasons], i) => {
      tx.objectStore('garments').put({ id, category, colors: [color], occasions, seasons, createdAt: i + 1, updatedAt: i + 1, enhance: 'skipped', images: { original: true, base: true } })
      tx.objectStore('images').put({ garmentId: id, kind: 'base', blob: blobs[i] })
      tx.objectStore('images').put({ garmentId: id, kind: 'original', blob: blobs[i] })
    })
    await new Promise((r) => (tx.oncomplete = r))
    db.close()
  })
  await p3.goto(URL + '#/outfit')
  await p3.reload()
  await p3.locator('.splash').waitFor(SPLASH_GONE)
  const carousel = p3.getByRole('list', { name: 'Sugerencias' })
  await carousel.waitFor()
  const slides = carousel.getByRole('listitem')
  const n0 = await slides.count()
  check(n0 >= 4, `sugiere outfits con el armario (${n0})`)
  check((await p3.locator('.filter-bar__summary').textContent()).trim().length > 0, 'el filtro de temporada viene puesto y se ve resumido')
  const firstSave = await slides.first().getByRole('button', { name: 'Guardar' }).boundingBox()
  check(firstSave.y + firstSave.height <= 844 - 56, `en el móvil, Guardar se ve sin desplazarse (y ${Math.round(firstSave.y + firstSave.height)})`)
  check((await slides.first().locator('p').count()) === 0, 'las sugerencias no llevan frase que comente el outfit')
  const progress = await p3.locator('.progress').boundingBox()
  check(Math.abs(progress.y + progress.height - (844 - 56)) <= 2, `el carrusel ocupa todo el alto libre (abajo en ${Math.round(progress.y + progress.height)})`)
  check((await p3.locator('.progress .label').textContent()).replace(/\s/g, '') === `1/${n0}`, 'contador de sugerencias bajo el carrusel')
  const boards = await carousel.locator('.board').evaluateAll((els) => els.slice(0, 3).map((b) => { const r = b.getBoundingClientRect(); return [...b.querySelectorAll('.board__cell')].every((c) => { const q = c.getBoundingClientRect(); return q.bottom <= r.bottom + 1 && q.top >= r.top - 1 }) }))
  check(boards.every(Boolean), 'los huecos de las prendas caben enteros en el tablero (sin recortar los zapatos)')
  await shot(p3, '12-sugerencias')

  await slides.first().getByRole('button', { name: 'Descartar' }).click()
  await p3.waitForFunction((n) => document.querySelectorAll('.carousel > li').length === n - 1, n0)
  check(true, 'descartar quita la sugerencia')
  await slides.first().getByRole('button', { name: 'Guardar' }).click()
  await p3.getByRole('status').filter({ hasText: 'Outfit guardado' }).waitFor()
  await p3.waitForFunction((n) => document.querySelectorAll('.carousel > li').length === n - 2, n0)
  check(true, 'guardar quita la sugerencia y avisa')
  await p3.reload()
  await p3.locator('.splash').waitFor(SPLASH_GONE)
  await carousel.waitFor()
  check((await slides.count()) === n0 - 2, 'las descartadas y guardadas no vuelven al recargar')

  await p3.getByRole('button', { name: 'Crea el tuyo' }).click()
  await p3.getByRole('button', { name: 'Guardar outfit' }).waitFor()
  check(await p3.getByRole('button', { name: 'Guardar outfit' }).isDisabled(), 'crea el tuyo: hace falta elegir al menos dos prendas')
  check((await p3.getByRole('button', { name: 'Jersey, Verde' }).count()) === 2, 'el jersey se puede elegir como parte de arriba o como chaqueta')
  await p3.getByRole('group', { name: 'Parte de arriba' }).getByRole('button', { name: 'Jersey, Verde' }).click()
  await p3.getByRole('button', { name: 'Pantalones, Gris' }).click()
  await p3.getByRole('button', { name: 'Zapatos, Rojo' }).click()
  await p3.getByRole('button', { name: 'Zapatos, Marrón' }).click()
  // las dos prendas de zapatos van volando a la vez: se espera a que aterrice la última (marrón)
  await p3.waitForFunction(() => document.querySelector('[aria-label="Zapatos, Marrón"]')?.getAttribute('aria-pressed') === 'true' && document.querySelectorAll('.build__board .board__cell img').length === 3)
  check(
    (await p3.getByRole('button', { name: 'Zapatos, Marrón' }).getAttribute('aria-pressed')) === 'true' &&
      (await p3.getByRole('button', { name: 'Zapatos, Rojo' }).getAttribute('aria-pressed')) === 'false' &&
      (await p3.getByRole('group', { name: 'Parte de arriba' }).getByRole('button', { name: 'Jersey, Verde' }).getAttribute('aria-pressed')) === 'true',
    'una sola prenda por hueco, sin perder las elegidas al pulsar rápido',
  )
  check((await p3.getByText(/compiten|Combina bien|no es de|Elige al menos/).count()) === 0, 'no comenta el outfit que se está montando')
  // Filtro de prendas debajo de Guardar outfit
  const pickFilters = p3.locator('.build__filters')
  await pickFilters.getByRole('button', { name: /^Filtrar/ }).click()
  await pickFilters.getByRole('button', { name: 'Azul', exact: true }).click()
  check(
    (await p3.getByRole('button', { name: 'Pantalones, Azul' }).count()) === 1 && (await p3.getByRole('button', { name: 'Pantalones, Gris' }).count()) === 0,
    'el filtro de prendas deja ver solo las del color elegido',
  )
  await pickFilters.getByRole('button', { name: 'Limpiar' }).click()
  check((await p3.getByRole('button', { name: 'Pantalones, Gris' }).count()) === 1, 'Limpiar vuelve a mostrar todas las prendas')
  await pickFilters.getByRole('button', { name: /^Filtrar/ }).click()
  // Categoría y temporada del outfit, en la caja junto al tablero
  const side = p3.locator('.build__side')
  await side.getByRole('button', { name: 'Business', exact: true }).click()
  await side.getByRole('button', { name: 'Invierno', exact: true }).click()
  check((await side.getByRole('button', { name: 'Invierno', exact: true }).getAttribute('aria-pressed')) === 'true', 'se eligen categoría y temporada del outfit')
  const boardBox = await p3.locator('.build__board .board').boundingBox()
  const sideBox = await side.boundingBox()
  check(Math.abs(boardBox.y - sideBox.y) <= 1 && Math.abs(boardBox.y + boardBox.height - (sideBox.y + sideBox.height)) <= 1, 'la caja ocupa todo el alto del tablero')
  const preview = await p3.locator('.build__preview').boundingBox()
  await p3.getByRole('button', { name: 'Abrigo, Beige' }).click()
  const previewAfter = await p3.locator('.build__preview').boundingBox()
  check(previewAfter.y >= 0 && previewAfter.y < 120 && preview.height === previewAfter.height, 'la vista previa sigue a la vista al elegir prendas de abajo')
  await shot(p3, '13-crea-el-tuyo')
  await p3.getByRole('button', { name: 'Guardar outfit' }).click()
  await p3.getByRole('status').filter({ hasText: 'Outfit guardado' }).waitFor()

  await p3.getByRole('status').getByRole('link', { name: 'Ver guardados' }).click()
  const savedList = p3.getByRole('list', { name: 'Outfits' })
  await savedList.waitFor()
  check((await savedList.getByRole('listitem').count()) === 2, 'los dos outfits aparecen en guardados')
  check(await savedList.evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length === 2), 'guardados en 2 columnas')
  await shot(p3, '14-guardados')
  await savedList.getByRole('link').first().click()
  const nameBox = p3.getByRole('textbox', { name: 'Nombre' })
  await nameBox.fill('Lunes')
  await nameBox.press('Enter')
  await p3.getByRole('button', { name: 'Cena', exact: true }).click()
  await p3.waitForFunction(() => document.querySelector('.detail__name')?.textContent === 'Lunes')
  const dinnerOn = await p3
    .waitForFunction(() => [...document.querySelectorAll('.tag')].find((b) => b.textContent === 'Cena')?.getAttribute('aria-pressed') === 'true', null, { timeout: 5000 })
    .then(() => true, () => false)
  const storedOutfit = await p3.evaluate(async () => {
    const db = await new Promise((r, j) => { const q = indexedDB.open('armaria'); q.onsuccess = () => r(q.result); q.onerror = j })
    const all = await new Promise((r) => { const q = db.transaction('outfits').objectStore('outfits').getAll(); q.onsuccess = () => r(q.result) })
    db.close()
    return all.find((o) => o.name === 'Lunes')
  })
  check(
    dinnerOn && storedOutfit?.occasion === 'dinner' && storedOutfit?.season === 'winter',
    `nombre, categoría y temporada del outfit se guardan (${JSON.stringify(storedOutfit && { name: storedOutfit.name, occasion: storedOutfit.occasion, season: storedOutfit.season })})`,
  )
  await p3.getByRole('group', { name: 'Temporada' }).getByRole('button', { name: 'Verano', exact: true }).click()
  await p3.waitForFunction(() => [...document.querySelectorAll('.tag')].find((b) => b.textContent === 'Verano')?.getAttribute('aria-pressed') === 'true', null, { timeout: 5000 })
  check(true, 'la temporada se puede cambiar en la ficha del outfit')
  await shot(p3, '15-outfit')
  await p3.getByRole('link', { name: '‹ Guardados' }).click()
  await savedList.waitFor()
  check((await savedList.textContent()).includes('Lunes') && (await savedList.textContent()).includes('Cena · Verano'), 'la lista muestra el nombre, la categoría y la temporada')
  await savedList.getByRole('link').first().click()
  await p3.getByRole('button', { name: 'Borrar outfit' }).click()
  await savedList.waitFor()
  check((await savedList.getByRole('listitem').count()) === 1, 'borrar un outfit')
  check(p3errors.length === 0, `outfits sin errores de página ${p3errors.join(' | ')}`)
  await ctx3.close()
} finally {
  await browser.close()
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(preview.pid), '/T', '/F'], { stdio: 'ignore' })
  else preview.kill()
}

if (failures.length) {
  console.error(`\n${failures.length} comprobación(es) fallida(s)`)
  process.exit(1)
}
console.log('\nE2E OK')
