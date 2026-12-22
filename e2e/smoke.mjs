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
  await page.getByRole('heading', { level: 1 }).waitFor({ timeout: 5000 })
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
  // Foto de prueba 3000x2000 generada en el navegador (rojo con un rectángulo azul)
  const jpeg = await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 3000; c.height = 2000
    const ctx = c.getContext('2d'); ctx.fillStyle = '#c00'; ctx.fillRect(0, 0, 3000, 2000)
    ctx.fillStyle = '#00c'; ctx.fillRect(1000, 500, 1000, 1000)
    const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9))
    return [...new Uint8Array(await b.arrayBuffer())]
  })
  await page.goto(URL + '#/armario/nueva')
  await page.getByLabel('Foto').setInputFiles({ name: 'prenda.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpeg) })
  await page.getByLabel('Categoría').selectOption('bottom')
  await page.getByLabel('Trabajo').check()
  await page.getByLabel('Invierno').check()
  await page.getByLabel('Color').fill('#123456')
  await page.getByRole('button', { name: 'Guardar prenda' }).click()
  await page.getByRole('heading', { level: 1, name: 'Parte de abajo' }).waitFor()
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
  check(await page.locator('main img').evaluate((img) => img.complete && img.naturalWidth > 0), 'la imagen se muestra (blob: permitido por la CSP)')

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
  await page.getByRole('status').filter({ hasText: 'Importado' }).waitFor()
  check((await page.getByRole('status').filter({ hasText: 'Importado' }).textContent()).includes('1 prendas, 1 imágenes'), 'importa la copia')
  await page.goto(URL + '#/armario/' + garmentId)
  await page.getByRole('heading', { level: 1, name: 'Parte de abajo' }).waitFor()
  check(await page.locator('main img').first().evaluate((img) => new Promise((r) => img.complete ? r(img.naturalWidth === 2048) : (img.onload = () => r(img.naturalWidth === 2048)))), 'la prenda restaurada conserva su foto')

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
