/** Draws the bell for the home page, and cuts the picture that a shared link shows out of the first photograph of that page: node scripts/look/bell.mjs */
import fs from 'node:fs'
import sharp from 'sharp'

const W = 1600, H = 1000, X = 1120, Y = 452, K = 3.1, r1 = (v) => Math.round(v * 10) / 10
let seed = 29; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
const mark = fs.readFileSync('public/brand/mark.svg', 'utf8')
const defs = mark.slice(mark.indexOf('<defs>') + 6, mark.indexOf('</defs>')).replace(/<path id="b-[fk]\d"[^>]*\/>|<linearGradient id="b-(lf|lk|s)\d"[\s\S]*?<\/linearGradient>/g, '')
const rest = mark.slice(mark.indexOf('</defs>') + 7), from = rest.indexOf('<use href="#b-o"'), to = rest.lastIndexOf('<g fill="none"><use href="#b-f')
if (from < 0 || to < from) throw new Error('mark.svg is not drawn as this script expects')
const bell = rest.slice(from, to)

/** A ring as the eye sees it: a flat band with its lamps, cut into the half behind the bell and the half before it. */
function ring(R, lean, turn, band) {
  const a = (lean * Math.PI) / 180, b = (turn * Math.PI) / 180, n = [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)]
  const u0 = [n[1], -n[0], 0], l = Math.hypot(...u0), u = u0.map((v) => v / l), v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]]
  const eye = 0.13, see = ([x, y, z]) => [X + x * K, Y - (y * Math.cos(eye) - z * Math.sin(eye)) * K, z * Math.cos(eye) + y * Math.sin(eye)]
  const at = (t, h) => see([0, 1, 2].map((i) => R * (Math.cos(t) * u[i] + Math.sin(t) * v[i]) + n[i] * h)), N = 180, back = [], front = [], lamps = []
  for (let i = 0; i < N; i++) {
    const t0 = (i / N) * 2 * Math.PI, t1 = ((i + 1.12) / N) * 2 * Math.PI, q = [at(t0, -band), at(t1, -band), at(t1, band), at(t0, band)], deep = q[0][2], lit = 0.5 + 0.5 * Math.cos(t0 * 2 + turn / 40), near = deep / (R * 1.02)
    const c = [214, 160, 82].map((x, j) => Math.round(x * (0.42 + 0.3 * lit + 0.28 * near) + [30, 22, 10][j] * lit))
    ;(deep > 0 ? front : back).push(`<path d="M${q.map((p) => `${r1(p[0])} ${r1(p[1])}`).join('L')}Z" fill="rgb(${c.map((x) => Math.min(255, Math.max(0, x))).join(' ')})"/>`)
    if (i % 9 === 4) { const p = at(t0, 0); lamps.push([deep > 0, `<circle cx="${r1(p[0])}" cy="${r1(p[1])}" r="${r1(7 + 3 * near)}" fill="url(#glow)"/><circle cx="${r1(p[0])}" cy="${r1(p[1])}" r="1.7" fill="#fff3cf"/>`]) }
  }
  for (const [f, s] of lamps) (f ? front : back).push(s)
  return { back: back.join(''), front: front.join('') }
}
const rings = [ring(78, 8, 20, 1.5), ring(92, 24, 200, 1.6), ring(104, 38, 320, 1.7), ring(116, 14, 150, 1.8), ring(127, 52, 60, 1.8), ring(137, 30, 250, 1.9), ring(145, 47, 118, 2)]

/** Clouds in rows, each a line of round heads. */
function cloud(y, size, colour, light) {
  let d = `M0 ${H}V${y}`, x = 0
  while (x < W) { const w = size * (0.22 + rnd() * 0.6), a = r1(w * (0.52 + rnd() * 0.12)), next = y + Math.sin(x / 210 + size) * size * 0.16; d += `A${a} ${a} 0 0 1 ${r1(x + w)} ${r1(next)}`; x += w }
  return `<linearGradient id="c${y}" gradientUnits="userSpaceOnUse" x1="0" y1="${y - size * 0.4}" x2="0" y2="${y + size * 0.7}"><stop stop-color="${light}"/><stop offset=".3" stop-color="${colour}"/></linearGradient><path d="${d}V${H}Z" fill="url(#c${y})"/>`
}
const stars = [...Array(170)].map(() => { const y = rnd() ** 1.5 * 520; return `<circle cx="${r1(rnd() * W)}" cy="${r1(y)}" r="${r1(0.4 + rnd() ** 3 * 1.3)}" opacity="${r1((0.25 + rnd() * 0.7) * (1 - y / 640))}"/>` }).join('')

/** The chain that leads in: links lying flat and links on edge, taking turns, larger towards the eye. */
const chain = [], ends = [[330, 962], [1062, 560]]
for (let i = 0, t = 0; t < 0.985; i++) {
  const s = (1 - t) ** 1.5, step = 0.012 + 0.088 * s, m = t + step / 2, x = ends[0][0] + (ends[1][0] - ends[0][0]) * m, sag = Math.sin(Math.PI * m) * 34, y = ends[0][1] + (ends[1][1] - ends[0][1]) * m + sag, long = 6 + 74 * s, wide = i % 2 ? long * 0.13 : long * 0.36, turn = -28.8 + 9 * Math.cos(Math.PI * m) * -0.55, thick = Math.max(1.3, long * 0.13)
  const shape = `<ellipse rx="${r1(long * 0.66)}" ry="${r1(wide)}"`, at = `translate(${r1(x)} ${r1(y)}) rotate(${r1(turn)})`
  chain.push(`<g transform="${at}" fill="none">${shape} stroke="#2a180b" stroke-width="${r1(thick * 1.5)}"/>${shape} stroke="url(#link)" stroke-width="${r1(thick)}"/></g>${i % 3 === 0 ? `<circle cx="${r1(x)}" cy="${r1(y - wide - thick)}" r="${r1(5 + 15 * s)}" fill="url(#glow)"/>` : ''}`)
  t += step
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><defs>${defs}
<linearGradient id="sky" x2="0" y2="1"><stop stop-color="#0c1122"/><stop offset=".3" stop-color="#1b2a45"/><stop offset=".5" stop-color="#4a4360"/><stop offset=".63" stop-color="#a55a45"/><stop offset=".74" stop-color="#e09a55"/><stop offset=".83" stop-color="#f3cd8c"/></linearGradient>
<radialGradient id="glow"><stop stop-color="#ffe6a6" stop-opacity=".95"/><stop offset=".35" stop-color="#ffb552" stop-opacity=".38"/><stop offset="1" stop-color="#ff9a3a" stop-opacity="0"/></radialGradient>
<radialGradient id="halo"><stop stop-color="#ffcf86" stop-opacity=".5"/><stop offset=".5" stop-color="#f09a50" stop-opacity=".16"/><stop offset="1" stop-color="#f09a50" stop-opacity="0"/></radialGradient>
<linearGradient id="link" x2="0" y2="1"><stop stop-color="#ffe3a0"/><stop offset=".5" stop-color="#bd8638"/><stop offset="1" stop-color="#5b3714"/></linearGradient>
<linearGradient id="shade" x2="1" y2="0"><stop stop-color="#0c1020" stop-opacity=".78"/><stop offset=".42" stop-color="#0c1020" stop-opacity=".34"/><stop offset=".62" stop-color="#0c1020" stop-opacity="0"/></linearGradient></defs>
<path d="M0 0H${W}V${H}H0Z" fill="url(#sky)"/><g fill="#fff6df">${stars}</g>${cloud(770, 150, '#e2ac7c', '#ffe3b0')}
<circle cx="${X}" cy="${Y + 40}" r="470" fill="url(#halo)"/><g>${[...rings].reverse().map((r) => r.back).join('')}</g>
${cloud(842, 190, '#b98983', '#f3c79c')}<g transform="translate(${X} ${Y}) scale(${K})">${bell}</g><circle cx="${X}" cy="${Y + 96}" r="120" fill="url(#halo)"/>
<g>${rings.map((r) => r.front).join('')}</g>${chain.reverse().join('')}${cloud(912, 230, '#8a6a78', '#d9a08d')}${cloud(966, 260, '#4c4258', '#8d6f80')}<path d="M0 0H${W}V${H}H0Z" fill="url(#shade)"/></svg>
`
fs.mkdirSync('public/brand/landing', { recursive: true })
fs.writeFileSync('public/brand/landing/bell.svg', svg.replace(/\n/g, ''))
const card = await sharp('public/brand/landing/hero-gold.webp').resize(1200).extract({ left: 0, top: 0, width: 1200, height: 630 }).jpeg({ quality: 88, mozjpeg: true }).toBuffer()
for (const n of ['opengraph', 'twitter']) fs.writeFileSync(`app/${n}-image.jpg`, card)
console.log(Math.round(svg.length / 1024), 'KB drawn,', Math.round(card.length / 1024), 'KB card')
