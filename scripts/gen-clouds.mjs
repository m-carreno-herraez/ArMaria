// Genera src/assets/clouds.png: nubes en escala de grises (ruido fractal), para la pantalla de carga.
// Determinista (semilla fija) y sin dependencias. Uso: npm run clouds
import { deflateSync } from 'node:zlib'
import { writeFileSync } from 'node:fs'

const W = 600
const H = 1066
const SEED = 7

// --- ruido de valor con interpolación suave ---
function hash(x, y, s) {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10)
function noise(x, y, s) {
  const x0 = Math.floor(x), y0 = Math.floor(y)
  const fx = fade(x - x0), fy = fade(y - y0)
  const a = hash(x0, y0, s), b = hash(x0 + 1, y0, s), c = hash(x0, y0 + 1, s), d = hash(x0 + 1, y0 + 1, s)
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy
}
function fbm(x, y, s) {
  let v = 0, amp = 0.5, f = 1
  for (let o = 0; o < 6; o++) { v += amp * noise(x * f, y * f, s + o); amp *= 0.5; f *= 2 }
  return v
}
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t) }

const raw = Buffer.alloc((W + 1) * H)
for (let y = 0; y < H; y++) {
  raw[y * (W + 1)] = 0
  for (let x = 0; x < W; x++) {
    const nx = (x / W) * 3.2, ny = (y / H) * 5.2
    // deformación para que no parezca ruido plano
    const wx = nx + (fbm(nx * 0.8, ny * 0.8, SEED + 20) - 0.5) * 1.1
    const wy = ny + (fbm(nx * 0.8 + 9, ny * 0.8, SEED + 30) - 0.5) * 1.1
    const dens = fbm(wx, wy, SEED)
    const body = smooth(0.33, 0.6, dens)
    // sombreado: la parte baja de cada nube es algo más oscura (ilumina desde arriba)
    const lit = fbm(wx, wy - 0.12, SEED)
    const shade = Math.min(1, Math.max(0, (lit - dens) * 7 + 0.5))
    const sky = 128 + (y / H) * 60 // gris medio arriba, claro abajo
    const cloud = 236 + shade * 19
    const v = sky + (cloud - sky) * body - (1 - shade) * 26 * body
    raw[y * (W + 1) + 1 + x] = Math.max(0, Math.min(255, Math.round(v + (hash(x, y, 99) - 0.5) * 2.2)))
  }
}

const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0 })
const crc32 = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}
const ihdr = Buffer.alloc(13)
ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 0 // 8 bits, gris
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
])
writeFileSync('src/assets/clouds.png', png)
console.log(`clouds.png ${W}x${H} · ${(png.length / 1024).toFixed(0)} KB`)
