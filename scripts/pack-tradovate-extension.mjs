// Prépare l'extension « Caldra pour Tradovate » :
//   1. dessine les icônes (16, 32, 48, 128 px) dans extension/tradovate/icons ;
//   2. crée public/downloads/caldra-tradovate.zip (à charger dans Chrome ou à envoyer
//      au Chrome Web Store, manifest.json à la racine).
// Aucune dépendance : PNG et ZIP sont écrits à la main avec zlib.
//
//   node scripts/pack-tradovate-extension.mjs
import { deflateSync, deflateRawSync } from 'node:zlib'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const EXT = join(ROOT, 'extension', 'tradovate')
const OUT = join(ROOT, 'public', 'downloads', 'caldra-tradovate.zip')
const FILES = ['manifest.json', 'background.js', 'bridge.js', 'content.js', 'core.js', 'inject.js', 'popup.html', 'popup.css', 'popup.js']
const SIZES = [16, 32, 48, 128]

// ── CRC32 ──────────────────────────────────────────────────────────────────────
const CRC = new Uint32Array(256).map((_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
function crc32(buf) {
  let c = 0xffffffff
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

// ── Icône : carré noir arrondi, anneau blanc ouvert (un « C »), point violet ─────
function coverage(x, y) {
  // x, y dans [0, 1]
  const r = 0.22, inX = Math.min(Math.max(x, r), 1 - r), inY = Math.min(Math.max(y, r), 1 - r)
  const bg = (x - inX) ** 2 + (y - inY) ** 2 <= r * r
  if (!bg) return null
  const dx = x - 0.5, dy = y - 0.5, d = Math.hypot(dx, dy)
  const ang = Math.atan2(dy, dx) * 180 / Math.PI
  if (d >= 0.205 && d <= 0.315 && Math.abs(ang) > 42) return [255, 255, 255]
  if (d <= 0.075) return [153, 132, 216]
  return [0, 0, 0]
}

function png(size) {
  const SS = 6
  const raw = Buffer.alloc((size * 4 + 1) * size)
  for (let py = 0; py < size; py++) {
    raw[py * (size * 4 + 1)] = 0
    for (let px = 0; px < size; px++) {
      let r = 0, g = 0, b = 0, a = 0
      for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) {
        const c = coverage((px + (sx + 0.5) / SS) / size, (py + (sy + 0.5) / SS) / size)
        if (c) { r += c[0]; g += c[1]; b += c[2]; a++ }
      }
      const o = py * (size * 4 + 1) + 1 + px * 4
      raw[o] = a ? Math.round(r / a) : 0
      raw[o + 1] = a ? Math.round(g / a) : 0
      raw[o + 2] = a ? Math.round(b / a) : 0
      raw[o + 3] = Math.round(255 * a / (SS * SS))
    }
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
    const td = Buffer.concat([Buffer.from(type, 'ascii'), data])
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td))
    return Buffer.concat([len, td, crc])
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ])
}

// ── ZIP (deflate, noms UTF-8, date fixe pour un fichier reproductible) ──────────
function zip(entries) {
  const DATE = ((2026 - 1980) << 9) | (12 << 5) | 12
  const locals = [], centrals = []
  let offset = 0
  for (const { name, data } of entries) {
    const nameBuf = Buffer.from(name, 'utf8')
    const comp = deflateRawSync(data, { level: 9 })
    const crc = crc32(data)
    const lh = Buffer.alloc(30)
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6); lh.writeUInt16LE(8, 8)
    lh.writeUInt16LE(0, 10); lh.writeUInt16LE(DATE, 12); lh.writeUInt32LE(crc, 14)
    lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(data.length, 22); lh.writeUInt16LE(nameBuf.length, 26); lh.writeUInt16LE(0, 28)
    const ch = Buffer.alloc(46)
    ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x0800, 8); ch.writeUInt16LE(8, 10)
    ch.writeUInt16LE(0, 12); ch.writeUInt16LE(DATE, 14); ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(comp.length, 20)
    ch.writeUInt32LE(data.length, 24); ch.writeUInt16LE(nameBuf.length, 28); ch.writeUInt16LE(0, 30); ch.writeUInt16LE(0, 32)
    ch.writeUInt16LE(0, 34); ch.writeUInt16LE(0, 36); ch.writeUInt32LE(0, 38); ch.writeUInt32LE(offset, 42)
    locals.push(lh, nameBuf, comp)
    centrals.push(ch, nameBuf)
    offset += 30 + nameBuf.length + comp.length
  }
  const cd = Buffer.concat(centrals)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(0, 4); end.writeUInt16LE(0, 6)
  end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10)
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16); end.writeUInt16LE(0, 20)
  return Buffer.concat([...locals, cd, end])
}

mkdirSync(join(EXT, 'icons'), { recursive: true })
const icons = SIZES.map(s => ({ name: `icons/${s}.png`, data: png(s) }))
for (const i of icons) writeFileSync(join(EXT, i.name), i.data)

const manifest = JSON.parse(readFileSync(join(EXT, 'manifest.json'), 'utf8'))
const entries = [...FILES.map(name => ({ name, data: readFileSync(join(EXT, name)) })), ...icons]
mkdirSync(dirname(OUT), { recursive: true })
const out = zip(entries)
writeFileSync(OUT, out)
console.log(`Caldra pour Tradovate v${manifest.version} : ${entries.length} fichiers, ${(out.length / 1024).toFixed(1)} Ko → public/downloads/caldra-tradovate.zip`)
