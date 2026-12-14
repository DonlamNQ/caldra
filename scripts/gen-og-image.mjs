// Génère l'image de partage du site (public/og.png, 1200×630) : fond noir,
// lavis violet, logo, phrase du hero en Geist et courbe de session violette.
// À relancer si le message du hero change :
//   node scripts/gen-og-image.mjs
// Rendu via @vercel/og (embarqué dans Next), avec le même contournement des
// chemins sous Windows que scripts/gen-notif-icons.mjs.

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const ogDir = path.join(root, 'node_modules/next/dist/compiled/@vercel/og')
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'caldra-og-'))
for (const f of ['noto-sans-v27-latin-regular.ttf', 'yoga.wasm', 'resvg.wasm']) {
  fs.copyFileSync(path.join(ogDir, f), path.join(tmp, f))
}
const src = fs.readFileSync(path.join(ogDir, 'index.node.js'), 'utf8')
  .replace(/fileURLToPath\(join\(import\.meta\.url, "\.\.\/([^"]+)"\)\)/g, 'fileURLToPath(new URL("./$1", import.meta.url))')
fs.writeFileSync(path.join(tmp, 'index.node.js'), src)

const { ImageResponse } = await import(pathToFileURL(path.join(tmp, 'index.node.js')).href)
const React = createRequire(path.join(root, 'package.json'))('react')
const h = React.createElement
const font = f => fs.readFileSync(path.join(root, 'lib/pdf/fonts', f))

const W = 1200, H = 630
const VIOLET = '#9984d8'
const ASH = '#b3b3b3'

// Courbe de marché (même générateur que la landing) : deux « chocs » signalés.
function rng(seed) {
  let s = seed % 2147483647
  if (s <= 0) s += 2147483646
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}
const r = rng(11)
const n = 80
const pts = []
let y = 150
for (let i = 0; i < n; i++) {
  y += (r() - 0.5) * 22 - 1.2
  if (i === 30) y += 34
  if (i === 55) y += 52
  y = Math.max(40, Math.min(196, y))
  pts.push([(i / (n - 1)) * W, y])
}
const line = 'M' + pts.map(([x, yy]) => `${x.toFixed(1)} ${yy.toFixed(1)}`).join('L')
const pings = [30, 55].map(i => pts[i])
const curve = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="220" viewBox="0 0 ${W} 220">
  <defs>
    <linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${VIOLET}" stop-opacity=".26"/><stop offset="1" stop-color="${VIOLET}" stop-opacity="0"/></linearGradient>
    <linearGradient id="f" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".15"/><stop offset=".45" stop-color="#fff" stop-opacity="1"/><stop offset="1" stop-color="#fff" stop-opacity="1"/></linearGradient>
    <mask id="m"><rect width="${W}" height="220" fill="url(#f)"/></mask>
  </defs>
  <g mask="url(#m)">
    <path d="${line}L${W} 220L0 220Z" fill="url(#a)"/>
    <path d="${line}" fill="none" stroke="${VIOLET}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>
  </g>
  ${pings.map(([x, yy]) => `<circle cx="${x.toFixed(1)}" cy="${yy.toFixed(1)}" r="13" fill="none" stroke="${VIOLET}" stroke-opacity=".35" stroke-width="1.5"/><circle cx="${x.toFixed(1)}" cy="${yy.toFixed(1)}" r="5.5" fill="${VIOLET}"/>`).join('')}
</svg>`

// Grille très fine, estompée vers le bas (comme les bandes « nuit » du site).
let grid = ''
for (let x = 0; x <= W; x += 60) grid += `<line x1="${x}" y1="0" x2="${x}" y2="${H}"/>`
for (let gy = 0; gy <= H; gy += 60) grid += `<line x1="0" y1="${gy}" x2="${W}" y2="${gy}"/>`
const gridSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs><radialGradient id="g" cx="0.28" cy="0" r="0.75"><stop offset="0" stop-color="#fff" stop-opacity="1"/><stop offset=".65" stop-color="#fff" stop-opacity="0"/></radialGradient><mask id="gm"><rect width="${W}" height="${H}" fill="url(#g)"/></mask></defs>
  <g mask="url(#gm)" stroke="#1a1a1d" stroke-width="1">${grid}</g>
</svg>`

const mark = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="36 40 116 112" width="40" height="39"><path fill="#fff" d="M120 52A52 52 0 1 0 120 140L120 124A36 36 0 1 1 120 68Z"/><circle fill="#fff" fill-opacity=".6" cx="138" cy="96" r="8"/></svg>`
const uri = svg => 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64')
// Espaces insécables : Satori élargit certaines espaces ordinaires dans une ligne courte.
const nb = t => t.replace(/ /g, '\u00a0')

const el = h('div', {
  style: {
    width: W, height: H, display: 'flex', flexDirection: 'column', position: 'relative',
    background: '#000', fontFamily: 'Geist', color: '#fff',
  },
},
  // lavis violet en haut à gauche
  h('div', { style: { position: 'absolute', left: 0, top: 0, width: W, height: H, display: 'flex', backgroundImage: 'radial-gradient(ellipse 75% 70% at 22% 0%, rgba(123,78,245,0.34), rgba(82,49,184,0.10) 55%, rgba(0,0,0,0) 80%)' } }),
  h('img', { src: uri(gridSvg), width: W, height: H, style: { position: 'absolute', left: 0, top: 0 } }),
  h('img', { src: uri(curve), width: W, height: 220, style: { position: 'absolute', left: 0, bottom: 0 } }),
  // contenu
  h('div', { style: { position: 'relative', display: 'flex', flexDirection: 'column', padding: '64px 76px 0' } },
    h('div', { style: { display: 'flex', alignItems: 'center', gap: 14 } },
      h('img', { src: uri(mark), width: 40, height: 39 }),
      h('div', { style: { fontSize: 34, fontWeight: 600, letterSpacing: '-0.04em' } }, 'Caldra'),
    ),
    h('div', { style: { display: 'flex', flexDirection: 'column', marginTop: 54, fontSize: 66, fontWeight: 600, letterSpacing: '-0.05em', lineHeight: 1.04 } },
      h('div', null, 'Caldra t’arrête pendant le trade,'),
      h('div', { style: { color: ASH } }, 'pas le lendemain.'),
    ),
    h('div', { style: { display: 'flex', flexDirection: 'column', marginTop: 28, fontSize: 27, lineHeight: 1.42, color: ASH } },
      h('div', null, nb('Alertes de discipline en direct et journal de trading automatique,')),
      h('div', null, nb('sur cTrader, MetaTrader 5, Interactive Brokers et Tradovate.')),
    ),
  ),
)

const res = new ImageResponse(el, {
  width: W,
  height: H,
  fonts: [
    { name: 'Geist', data: font('Geist-Regular.ttf'), weight: 400, style: 'normal' },
    { name: 'Geist', data: font('Geist-SemiBold.ttf'), weight: 600, style: 'normal' },
  ],
})
const out = path.join(root, 'public/og.png')
fs.writeFileSync(out, Buffer.from(await res.arrayBuffer()))
fs.rmSync(tmp, { recursive: true, force: true })
console.log(`public/og.png (${W}×${H}, ${fs.statSync(out).size} octets)`)
