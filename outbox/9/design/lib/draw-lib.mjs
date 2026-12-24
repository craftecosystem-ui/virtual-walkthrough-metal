/**
 * Drawing a plan as an architect would, from outlines in metres. Everything returns SVG text; `save` writes the SVG and a PNG beside it.
 * `view(k, ox, oy)` turns metres into drawing units: k units to a metre, with the drawing's corner at (ox, oy).
 */
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'

export const INK = '#2a221c', PAPER = '#f3ecdf', FLOOR = '#f6f0e3', ROOFED = '#e9dfcc', WATER = '#a9c4c6', DEEP = '#6f9aa2', RED = '#a8442a', GREEN = '#7f8a62', ROCK = '#cbb99f'
export const SERIF = "'Cormorant Garamond','Palatino Linotype','Book Antiqua',Palatino,Georgia,serif"
export const f = (n) => String(Math.round(n * 100) / 100)
export const attrs = (o = {}) => Object.entries(o).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => ` ${k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())}="${v}"`).join('')
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')

export function view(k, ox = 0, oy = 0) {
  const X = (x) => (x - ox) * k, Y = (y) => (y - oy) * k, p = ([x, y]) => `${f(X(x))} ${f(Y(y))}`
  const d = (q, open) => 'M' + q.map(p).join('L') + (open ? '' : 'Z')
  const v = {
    k, X, Y, p, d,
    path: (q, o) => `<path d="${typeof q === 'string' ? q : d(q)}"${attrs(o)}/>`,
    paths: (list, o) => `<path d="${list.map((q) => d(q)).join('')}"${attrs(o)}/>`,
    line: (q, o) => `<path d="${d(q, true)}"${attrs({ fill: 'none', ...o })}/>`,
    /** Many separate lines as one path: far smaller than one element each. */
    lines: (list, o) => `<path d="${list.map((q) => d(q, true)).join('')}"${attrs({ fill: 'none', ...o })}/>`,
    circle: ([x, y], r, o) => `<circle cx="${f(X(x))}" cy="${f(Y(y))}" r="${f(r * k)}"${attrs(o)}/>`,
    circles: (list, r, o) => `<path d="${list.map(([x, y]) => `M${f(X(x) - r * k)} ${f(Y(y))}a${f(r * k)} ${f(r * k)} 0 1 0 ${f(2 * r * k)} 0a${f(r * k)} ${f(r * k)} 0 1 0 ${f(-2 * r * k)} 0Z`).join('')}"${attrs(o)}/>`,
    /** size in drawing units; `halo` clears the pattern behind the letters */
    text: ([x, y], s, size, o = {}) => { const { halo, turn, dx = 0, dy = 0, ...rest } = o, a = `x="${f(X(x) + dx)}" y="${f(Y(y) + dy)}"${turn ? ` transform="rotate(${f(turn)} ${f(X(x) + dx)} ${f(Y(y) + dy)})"` : ''}`, t = attrs({ fontFamily: SERIF, fontSize: f(size), textAnchor: 'middle', fill: INK, ...rest }); return (halo ? `<text ${a}${t.replace(/ fill="[^"]*"/, '')} fill="${halo}" stroke="${halo}" stroke-width="${f(size * 0.42)}" stroke-linejoin="round">${esc(s)}</text>` : '') + `<text ${a}${t}>${esc(s)}</text>` },
  }
  return v
}

/** Rock left standing round the spaces: the nearer to a wall, the darker. `outlines` are closed paths in drawing units. */
export const poche = (ds, k, bands = [[7, '#b7a287', 0.55], [4.4, '#8d7862', 0.6], [2.5, '#54463a', 0.85], [1.15, '#2c241e', 1]]) => { const D = ds.join(''); return bands.map(([w, c, o]) => `<path d="${D}" fill="${c}" stroke="${c}" stroke-width="${f(w * 2 * k)}" stroke-linejoin="round" opacity="${o}"/>`).join('') }

/** Lines of equal height of f(x, y) over a box, by marching squares. */
export function contours(fn, [x0, y0, x1, y1], step, levels) {
  const nx = Math.ceil((x1 - x0) / step), ny = Math.ceil((y1 - y0) / step), H = []
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) H.push(fn(x0 + i * step, y0 + j * step))
  const at = (i, j) => H[j * (nx + 1) + i], out = []
  for (const L of levels) { const segs = []
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], h = c.map((q) => at(...q)), cut = []; for (let e = 0; e < 4; e++) { const a = h[e], b = h[(e + 1) % 4]; if (a >= L !== b >= L) { const t = (L - a) / (b - a), p = c[e], q = c[(e + 1) % 4]; cut.push([x0 + (p[0] + (q[0] - p[0]) * t) * step, y0 + (p[1] + (q[1] - p[1]) * t) * step]) } } for (let e = 0; e + 1 < cut.length; e += 2) segs.push([cut[e], cut[e + 1]]) }
    // join the pieces into long lines
    const key = (p) => `${p[0].toFixed(3)},${p[1].toFixed(3)}`, M = new Map(); segs.forEach((s, i) => s.forEach((p) => { const k = key(p); M.set(k, [...(M.get(k) ?? []), i]) })); const used = new Uint8Array(segs.length)
    for (let i = 0; i < segs.length; i++) { if (used[i]) continue; used[i] = 1; const l = [...segs[i]]; for (const end of [1, 0]) for (;;) { const tip = end ? l[l.length - 1] : l[0], n = (M.get(key(tip)) ?? []).find((q) => !used[q]); if (n === undefined) break; used[n] = 1; const [a, b] = segs[n], o = key(a) === key(tip) ? b : a; if (end) l.push(o); else l.unshift(o) } if (l.length > 6) out.push({ level: L, line: l }) } }
  return out
}

/** Shadow a wall throws on an open floor: the floor, less the floor moved by (dx, dy). Classical light, from the upper left. */
export const shade = (v, q, [dx, dy], o) => { const id = `sh${++n}`; return `<clipPath id="${id}"><path d="${v.d(q)}"/></clipPath><g clip-path="url(#${id})"><path fill-rule="evenodd" d="M-99999-99999H99999V99999H-99999Z${v.d(q.map(([x, y]) => [x + dx, y + dy]))}"${attrs({ fill: '#3a2c20', opacity: 0.2, ...o })}/></g>` }
/** Shadow of a thing that stands up: its outline swept along (dx, dy). */
export const cast = (v, q, [dx, dy], o, steps = 28) => `<path d="${[...Array(steps + 1)].map((_, i) => v.d(q.map(([x, y]) => [x + (dx * i) / steps, y + (dy * i) / steps]))).join('')}"${attrs({ fill: '#3a2c20', opacity: 0.2, fillRule: 'nonzero', ...o })}/>`
let n = 0
/** Letters set one by one along a circle: they read clockwise, or with `under` along the lower side, left to right. az is the middle of the words. */
export const arcText = (v, c, r, az, s, size, { under, track = 0.2, halo, ...o } = {}) => { const w = (ch) => (ch === ' ' ? 0.3 : /[a-z]/.test(ch) ? (/[iljtf]/.test(ch) ? 0.32 : /[mw]/.test(ch) ? 0.84 : /[rs]/.test(ch) ? 0.42 : 0.55) : /[IJ]/.test(ch) ? 0.36 : /[MW]/.test(ch) ? 0.92 : /[LEFSP]/.test(ch) ? 0.58 : 0.74) + track, len = [...s].reduce((a, ch) => a + w(ch), 0) * size, R = r * v.k, set = (o) => { let q = -len / 2; return [...s].map((ch) => { const m = q + (w(ch) * size) / 2; q += w(ch) * size; if (ch === ' ') return ''; const a = ((az + ((under ? -1 : 1) * (m / R) * 180) / Math.PI) * Math.PI) / 180; return v.text([c[0] + r * Math.sin(a), c[1] - r * Math.cos(a)], ch, size, { ...o, turn: (a * 180) / Math.PI + (under ? 180 : 0) }) }).join('') }; return (halo ? set({ ...o, fill: halo, stroke: halo, strokeWidth: f(size * 0.42), strokeLinejoin: 'round' }) : '') + set(o) }
export const clip = (v, q, inner) => { const id = `cl${++n}`; return `<clipPath id="${id}"><path clip-rule="evenodd" d="${Array.isArray(q[0]?.[0]) ? q.map((a) => v.d(a)).join('') : v.d(q)}"/></clipPath><g clip-path="url(#${id})">${inner}</g>` }

export const northArrow = (x, y, r) => `<g transform="translate(${x} ${y})" fill="none" stroke="${INK}" stroke-width="${f(r / 45)}"><circle r="${r}"/><circle r="${f(r * 0.9)}" stroke-width="${f(r / 110)}"/>${[...Array(16)].map((_, i) => `<path d="M0 ${f(-r)}V${f(-r * (i % 4 ? 0.84 : 0.7))}" transform="rotate(${i * 22.5})" stroke-width="${f(r / 90)}"/>`).join('')}<path d="M0 ${f(-r * 1.28)}L${f(r * 0.17)} 0H${f(-r * 0.17)}Z" fill="${INK}"/><path d="M0 ${f(r * 0.84)}L${f(r * 0.17)} 0H${f(-r * 0.17)}Z" fill="${PAPER}"/><text y="${f(-r * 1.42)}" font-family="${SERIF}" font-size="${f(r * 0.5)}" text-anchor="middle" fill="${INK}" stroke="none">N</text></g>`
/** A bar scale: `marks` in metres, `k` units to a metre. */
export const scaleBar = (x, y, k, marks, size) => { const h = size * 0.42, end = marks[marks.length - 1]; return `<g font-family="${SERIF}" font-size="${size}" fill="${INK}" text-anchor="middle">${marks.slice(0, -1).map((a, i) => `<rect x="${f(x + a * k)}" y="${y}" width="${f((marks[i + 1] - a) * k)}" height="${f(h)}" fill="${i % 2 ? PAPER : INK}" stroke="${INK}" stroke-width="${f(size / 18)}"/>`).join('')}${marks.map((a) => `<text x="${f(x + a * k)}" y="${f(y - size * 0.4)}">${a}</text>`).join('')}<text x="${f(x + end * k + size * 1.4)}" y="${f(y + h)}" text-anchor="start">metres</text></g>` }

/** Write `file` (without extension) as SVG and PNG. sharp is taken from the project the command is run in. */
export async function save(file, w, h, body, width = 2400, background = PAPER) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f(w)} ${f(h)}" width="${f(w)}" height="${f(h)}"><rect width="100%" height="100%" fill="${background}"/>${body}</svg>\n`
  fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file + '.svg', svg)
  const sharp = (await import(pathToFileURL(createRequire(path.join(process.cwd(), 'package.json')).resolve('sharp')).href)).default
  await sharp(Buffer.from(svg), { density: Math.max(1, (72 * width) / w), limitInputPixels: false, unlimited: true }).resize({ width }).png({ palette: true, quality: 92, effort: 8 }).toFile(file + '.png')
  console.log(path.basename(file), `${(svg.length / 1e6).toFixed(2)} MB svg, ${(fs.statSync(file + '.png').size / 1e6).toFixed(2)} MB png`)
}
