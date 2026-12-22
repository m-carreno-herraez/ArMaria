// Smoke test E2E en Chrome real contra `vite preview` con base path de GitHub Pages.
// Uso: npm run e2e   (hace build con BASE_PATH=ArmarIA, levanta preview y comprueba PWA + CSP)
import { chromium } from 'playwright-core'
import { spawn, spawnSync } from 'node:child_process'

const BASE = '/ArmarIA/'
const PORT = 4179
const URL = `http://localhost:${PORT}${BASE}`

const env = { ...process.env, BASE_PATH: 'ArmarIA' }
const build = spawnSync('npx vite build', { env, shell: true, stdio: 'inherit' })
if (build.status !== 0) process.exit(1)

const preview = spawn(`npx vite preview --port ${PORT} --strictPort`, {
  env,
  shell: true,
  stdio: 'ignore',
})
async function waitForServer(url, ms = 30000) {
  const end = Date.now() + ms
  while (Date.now() < end) {
    try { if ((await fetch(url)).ok) return } catch {}
    await new Promise((r) => setTimeout(r, 300))
  }
  throw new Error('vite preview no arrancó')
}
await waitForServer(URL)

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const failures = []
const check = (cond, msg) => (cond ? console.log(`  ✓ ${msg}`) : (failures.push(msg), console.log(`  ✗ ${msg}`)))

try {
  const context = await browser.newContext()
  const page = await context.newPage()
  const cspErrors = []
  page.on('console', (m) => /Content.Security.Policy|Refused to/i.test(m.text()) && cspErrors.push(m.text()))
  page.on('pageerror', (e) => cspErrors.push(String(e)))

  await page.goto(URL)
  await page.getByRole('heading', { level: 1, name: 'Armario' }).waitFor()
  check(true, 'la app carga bajo el base path')

  const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope)
  check(scope === URL, `service worker activo con scope ${scope}`)

  const manifest = await page.evaluate(async () => {
    const href = document.querySelector('link[rel=manifest]').href
    return (await fetch(href)).json()
  })
  check(manifest.start_url === BASE && manifest.scope === BASE, 'manifest con start_url/scope correctos')
  check(manifest.icons.some((i) => i.sizes === '512x512') && manifest.icons.some((i) => i.sizes === '192x192'), 'manifest con iconos 192 y 512')

  await page.getByRole('link', { name: 'Ajustes' }).click()
  await page.getByRole('heading', { level: 1, name: 'Ajustes' }).waitFor()
  check(page.url().endsWith('#/ajustes'), 'navegación por hash')

  // Offline: recarga sin red debe servir desde el precache del SW
  await page.reload() // asegura que la página está controlada por el SW
  await context.setOffline(true)
  await page.reload()
  await page.getByRole('heading', { level: 1 }).waitFor({ timeout: 15000 })
  check(true, 'funciona offline tras la primera visita')
  await context.setOffline(false)

  // La CSP debe bloquear conexiones fuera de la lista permitida
  const blocked = await page.evaluate(async () => {
    try { await fetch('https://example.com/'); return false } catch { return true }
  })
  check(blocked, 'CSP bloquea connect a dominios no permitidos')
  const unexpected = cspErrors.filter((e) => !e.includes('example.com'))
  check(unexpected.length === 0, `sin violaciones de CSP inesperadas ${unexpected.join(' | ')}`)

  // ---------- Fase 2: subida, guardado, backup ----------
  console.log('Fase 2')
  page.on('dialog', (d) => d.accept())
  // Foto de prueba 3000x2000 generada en el navegador: camiseta roja con textura sobre un fondo degradado
  const jpeg = await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 3000; c.height = 2000
    const ctx = c.getContext('2d')
    const g = ctx.createLinearGradient(0, 0, 3000, 2000); g.addColorStop(0, '#e9e2d0'); g.addColorStop(1, '#b9c4c9')
    ctx.fillStyle = g; ctx.fillRect(0, 0, 3000, 2000)
    // camiseta: cuerpo + mangas, desplazada a propósito para comprobar el centrado
    ctx.fillStyle = '#b3261e'
    ctx.beginPath()
    const P = [[1500,420],[1750,470],[2150,640],[2000,900],[1850,830],[1850,1650],[1050,1650],[1050,830],[900,900],[750,640],[1150,470]]
    P.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill()
    ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = 6
    for (let y = 520; y < 1650; y += 40) { ctx.beginPath(); ctx.moveTo(1060, y); ctx.lineTo(1840, y + 8); ctx.stroke() }
    ctx.fillStyle = '#e9e2d0'; ctx.beginPath(); ctx.ellipse(1500, 440, 130, 70, 0, 0, Math.PI); ctx.fill()
    const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9))
    return [...new Uint8Array(await b.arrayBuffer())]
  })
  await page.goto(URL + '#/armario/nueva')
  await page.getByLabel('Foto').setInputFiles({ name: 'prenda.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpeg) })
  await page.getByLabel('Categoría').selectOption('bottom')
  await page.getByLabel('Trabajo').check()
  await page.getByLabel('Invierno').check()
  await page.getByLabel('Color').fill('#123456')
  const t0 = Date.now()
  await page.getByRole('button', { name: 'Guardar prenda' }).click()
  await page.getByRole('heading', { level: 1, name: 'Parte de abajo' }).waitFor({ timeout: 180000 })
  console.log(`  · subida con quitar fondo: ${((Date.now() - t0) / 1000).toFixed(1)} s (primera vez, incluye cargar el modelo)`)
  const garmentId = decodeURIComponent(page.url().split('#/armario/')[1])
  check(!!garmentId, 'guarda la prenda y abre su ficha')
  check((await page.locator('dl').textContent()).includes('Trabajo'), 'ficha con ocasión')
  check((await page.locator('dl').textContent()).includes('#123456'), 'ficha con color')
  check((await page.locator('dl').textContent()).includes('pending'), 'estado de mejora pending')

  const stored = await page.evaluate(async (id) => {
    const db = await new Promise((r, j) => { const q = indexedDB.open('armaria'); q.onsuccess = () => r(q.result); q.onerror = j })
    const get = (store, key) => new Promise((r) => { const q = db.transaction(store).objectStore(store).get(key); q.onsuccess = () => r(q.result) })
    const g = await get('garments', id)
    const img = await get('images', [id, 'original'])
    const bmp = await createImageBitmap(img.blob)
    const out = { g, type: img.blob.type, isBlob: img.blob instanceof Blob, w: bmp.width, h: bmp.height }
    db.close()
    return out
  }, garmentId)
  check(stored.isBlob && stored.type === 'image/jpeg', 'foto guardada como Blob en IndexedDB')
  check(stored.w === 2048 && stored.h === 1365, `original reducida a 2048 px (${stored.w}x${stored.h})`)
  check(stored.g.category === 'bottom' && stored.g.seasons.join() === 'winter' && typeof stored.g.createdAt === 'number', 'campos guardados')
  check(await page.locator('main img').first().evaluate((img) => img.complete && img.naturalWidth > 0), 'la imagen se muestra (blob: permitido por la CSP)')

  await page.getByRole('button', { name: 'Editar' }).click()
  await page.getByLabel('Casual').check()
  await page.getByRole('button', { name: 'Guardar cambios' }).click()
  await page.getByRole('button', { name: 'Editar' }).waitFor()
  check((await page.locator('dl').textContent()).includes('Casual'), 'edición guardada')

  await page.goto(URL + '#/armario')
  check((await page.getByRole('list', { name: 'Prendas' }).getByRole('listitem').count()) === 1, 'aparece en el listado')

  // Exportar
  await page.goto(URL + '#/ajustes')
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportar copia' }).click()])
  const backupPath = await download.path()
  check(download.suggestedFilename().endsWith('.armaria'), 'exporta copia .armaria')

  // Borrar y reimportar
  await page.goto(URL + '#/armario/' + garmentId)
  await page.getByRole('button', { name: 'Borrar' }).click()
  await page.getByText('No hay prendas.').waitFor()
  check(true, 'borra la prenda')
  await page.goto(URL + '#/ajustes')
  await page.getByLabel('Archivo').setInputFiles(backupPath)
  await page.getByRole('status').filter({ hasText: 'Importado' }).waitFor({ timeout: 60000 })
  check((await page.getByRole('status').filter({ hasText: 'Importado' }).textContent()).includes('1 prendas, 3 imágenes'), 'importa la copia')
  await page.goto(URL + '#/armario/' + garmentId)
  await page.getByRole('heading', { level: 1, name: 'Parte de abajo' }).waitFor()
  check(await page.locator('main img').first().evaluate((img) => new Promise((r) => img.complete ? r(img.naturalWidth === 1024) : (img.onload = () => r(img.naturalWidth === 1024)))), 'la prenda restaurada muestra su imagen base')


  // ---------- Fase 3: quitar fondo, recortar, centrar, fondo liso ----------
  console.log('Fase 3')
  const info = await page.evaluate(async (id) => {
    const db = await new Promise((r, j) => { const q = indexedDB.open('armaria'); q.onsuccess = () => r(q.result); q.onerror = j })
    const get = (store, key) => new Promise((r) => { const q = db.transaction(store).objectStore(store).get(key); q.onsuccess = () => r(q.result) })
    const g = await get('garments', id)
    const analyse = async (rec) => {
      const bmp = await createImageBitmap(rec.blob)
      const c = new OffscreenCanvas(bmp.width, bmp.height); const ctx = c.getContext('2d'); ctx.drawImage(bmp, 0, 0)
      return { type: rec.blob.type, w: bmp.width, h: bmp.height, px: ctx.getImageData(0, 0, bmp.width, bmp.height).data }
    }
    const base = await analyse(await get('images', [id, 'base']))
    const mask = await analyse(await get('images', [id, 'mask']))
    db.close()
    const at = (a, x, y) => [...a.px.slice((y * a.w + x) * 4, (y * a.w + x) * 4 + 3)]
    // límites de lo que NO es fondo en la base y de lo blanco en la máscara
    const bounds = (a, test) => {
      let x0 = a.w, y0 = a.h, x1 = -1, y1 = -1
      for (let y = 0; y < a.h; y += 2) for (let x = 0; x < a.w; x += 2) {
        const i = (y * a.w + x) * 4
        if (test(a.px[i], a.px[i + 1], a.px[i + 2])) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y) }
      }
      return { x0, y0, x1, y1 }
    }
    return {
      images: g.images, display: g.enhance,
      base: { type: base.type, w: base.w, h: base.h, corners: [at(base, 2, 2), at(base, base.w - 3, 2), at(base, 2, base.h - 3), at(base, base.w - 3, base.h - 3)], center: at(base, base.w / 2, base.h / 2), box: bounds(base, (r, g, b) => Math.abs(r - 217) + Math.abs(g - 217) + Math.abs(b - 217) > 40) },
      mask: { type: mask.type, w: mask.w, h: mask.h, corner: at(mask, 2, 2), center: at(mask, mask.w / 2, mask.h / 2), box: bounds(mask, (r) => r > 128) },
    }
  }, garmentId)
  if (process.env.E2E_DUMP) {
    const files = await page.evaluate(async (id) => {
      const db = await new Promise((r, j) => { const q = indexedDB.open('armaria'); q.onsuccess = () => r(q.result); q.onerror = j })
      const out = {}
      for (const k of ['original', 'base', 'mask']) {
        const rec = await new Promise((r) => { const q = db.transaction('images').objectStore('images').get([id, k]); q.onsuccess = () => r(q.result) })
        out[k] = [...new Uint8Array(await rec.blob.arrayBuffer())]
      }
      db.close(); return out
    }, garmentId)
    const { writeFileSync } = await import('node:fs')
    writeFileSync(`${process.env.E2E_DUMP}/original.jpg`, Buffer.from(files.original))
    writeFileSync(`${process.env.E2E_DUMP}/base.jpg`, Buffer.from(files.base))
    writeFileSync(`${process.env.E2E_DUMP}/mask.png`, Buffer.from(files.mask))
  }
  check(info.images.base && info.images.mask && info.images.original, 'la prenda guarda original, base y máscara')
  check(info.base.type === 'image/jpeg' && info.base.w === 1024 && info.base.h === 1024, `base cuadrada 1024x1024 JPEG (${info.base.w}x${info.base.h})`)
  check(info.base.corners.every((c) => c.every((v) => Math.abs(v - 217) <= 3)), `esquinas con fondo liso gris claro ${JSON.stringify(info.base.corners[0])}`)
  check(info.base.center[0] > 120 && info.base.center[1] < 90 && info.base.center[2] < 90, `el centro es la prenda roja ${JSON.stringify(info.base.center)}`)
  const { box } = info.base
  const cx = (box.x0 + box.x1) / 2, cy = (box.y0 + box.y1) / 2
  check(Math.abs(cx - 512) < 40 && Math.abs(cy - 512) < 40, `prenda centrada (centro ${cx.toFixed(0)},${cy.toFixed(0)})`)
  check(Math.max(box.x1 - box.x0, box.y1 - box.y0) > 1024 * 0.7, `prenda ocupa la mayor parte del cuadro (${box.x1 - box.x0}x${box.y1 - box.y0})`)
  check(info.mask.type === 'image/png' && info.mask.w === 1024 && info.mask.corner[0] < 10 && info.mask.center[0] > 245, 'máscara PNG 1024: negro fuera, blanco en la prenda')
  const mbox = info.mask.box
  check(Math.abs(mbox.x0 - box.x0) < 24 && Math.abs(mbox.x1 - box.x1) < 24 && Math.abs(mbox.y0 - box.y0) < 24 && Math.abs(mbox.y1 - box.y1) < 24, 'la máscara coincide con la prenda de la base')

  // El modelo y el runtime WASM quedan en la caché del service worker
  const cached = await page.evaluate(async () => {
    const c = await caches.open('ml-assets'); return (await c.keys()).map((r) => new URL(r.url).pathname)
  })
  check(cached.some((u) => u.endsWith('model_quantized.onnx')) && cached.some((u) => u.endsWith('.wasm')), `modelo y WASM en caché del service worker (${cached.length} entradas)`)

  // Offline: subir otra prenda sin red usando solo lo cacheado
  await page.goto(URL + '#/armario/nueva')
  await page.reload() // la página debe estar controlada por el service worker
  await context.setOffline(true)
  await page.getByLabel('Foto').setInputFiles({ name: 'otra.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpeg) })
  const t1 = Date.now()
  await page.getByRole('button', { name: 'Guardar prenda' }).click()
  await page.getByRole('heading', { level: 1, name: 'Parte de arriba' }).waitFor({ timeout: 180000 })
  console.log(`  · segunda subida sin red: ${((Date.now() - t1) / 1000).toFixed(1)} s`)
  const offlineGarment = decodeURIComponent(page.url().split('#/armario/')[1])
  const hasBase = await page.evaluate(async (id) => {
    const db = await new Promise((r, j) => { const q = indexedDB.open('armaria'); q.onsuccess = () => r(q.result); q.onerror = j })
    const g = await new Promise((r) => { const q = db.transaction('garments').objectStore('garments').get(id); q.onsuccess = () => r(q.result) })
    db.close(); return !!g.images.base && !!g.images.mask
  }, offlineGarment)
  check(hasBase, 'quitar fondo funciona sin conexión tras la primera vez')
  await context.setOffline(false)

  const unexpected2 = cspErrors.filter((e) => !e.includes('example.com'))
  check(unexpected2.length === 0, `sin errores de página ni CSP ${unexpected2.join(' | ')}`)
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
