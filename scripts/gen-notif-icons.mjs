// Génère les images des notifications push : une par type d'alerte
// (public/notif/<type>.png, 192×192 : tuile sombre + icône violette) et le badge
// monochrome Android (public/notif/badge.png, 96×96 : logo Caldra blanc).
// Source des icônes : lib/alertIcons.ts. À relancer après tout ajout d'icône :
//   node scripts/gen-notif-icons.mjs
// Rendu via @vercel/og (embarqué dans Next). Sa résolution de chemins casse sous
// Windows : on en copie une version corrigée dans un dossier temporaire.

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
const { ALERT_ICONS } = await import(pathToFileURL(path.join(root, 'lib/alertIcons.ts')).href)
const h = React.createElement

const VIOLET = '#9984d8'
const TILE = '#0b0c0f'
const outDir = path.join(root, 'public/notif')
fs.mkdirSync(outDir, { recursive: true })

const dataUri = svg => 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64')

async function render(el, size, file) {
  const res = new ImageResponse(el, { width: size, height: size })
  fs.writeFileSync(path.join(outDir, file), Buffer.from(await res.arrayBuffer()))
}

for (const [type, inner] of Object.entries(ALERT_ICONS)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="104" height="104" fill="none" stroke="${VIOLET}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`
  await render(
    h('div', { style: { width: 192, height: 192, display: 'flex', alignItems: 'center', justifyContent: 'center', background: TILE, borderRadius: 42 } },
      h('img', { src: dataUri(svg), width: 104, height: 104 })),
    192, `${type}.png`)
}

// Badge Android : silhouette blanche sur fond transparent (seul l'alpha compte).
const mark = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="36 40 116 112" width="72" height="70"><path fill="#fff" d="M120 52A52 52 0 1 0 120 140L120 124A36 36 0 1 1 120 68Z"/><circle fill="#fff" cx="138" cy="96" r="8"/></svg>'
await render(
  h('div', { style: { width: 96, height: 96, display: 'flex', alignItems: 'center', justifyContent: 'center' } },
    h('img', { src: dataUri(mark), width: 72, height: 70 })),
  96, 'badge.png')

fs.rmSync(tmp, { recursive: true, force: true })
console.log(`${Object.keys(ALERT_ICONS).length} icônes + badge → public/notif`)
