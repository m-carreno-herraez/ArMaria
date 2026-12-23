// Genera los iconos PNG de la app y el favicon a partir de los SVG de diseno/logo/.
// Uso: node scripts/gen-icons.mjs   (usa Chrome a través de playwright-core, como e2e/smoke.mjs)
import { chromium } from 'playwright-core'
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs'

const src = (f) => `diseno/logo/${f}`

copyFileSync(src('favicon.svg'), 'public/icon.svg')

const targets = [
  ['icon-app.svg', 'public/icon-192.png', 192],
  ['icon-app.svg', 'public/icon-512.png', 512],
  ['icon-maskable.svg', 'public/icon-512-maskable.png', 512], // zona segura para máscara
  ['icon-app.svg', 'public/apple-touch-icon.png', 180],
]

const browser = await chromium.launch({ channel: 'chrome', headless: true })
for (const [svg, out, size] of targets) {
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 })
  const markup = readFileSync(src(svg), 'utf8').replace('<svg ', `<svg width="${size}" height="${size}" `)
  await page.setContent(`<body style="margin:0">${markup}</body>`)
  writeFileSync(out, await page.screenshot())
  await page.close()
}
await browser.close()
console.log('Iconos generados en public/')
