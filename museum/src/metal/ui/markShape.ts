export type Pt = [number, number]
export interface Orbit { id: string; r: number; axis: string }
export interface Great { profile: Pt[]; orbits: Orbit[]; sphere: { y: number } }
export type Size = 'small' | 'middle' | 'large'
type Metal = readonly [light: string, body: string, dark: string]
interface Ring { id: string; tilt: number; metal: Metal }

const LIT: Metal = ['#fff0b8', '#f0c468', '#bf8632'], BRASS: Metal = ['#fbdf98', '#d6a950', '#7d5620'], SILVER: Metal = ['#e4ded2', '#b1aa9c', '#5f584d'], INK = '#170d08'
export const POSE: Record<Size, Ring[]> = {
  small: [{ id: 'market', tilt: -76, metal: LIT }],
  middle: [{ id: 'market', tilt: -76, metal: LIT }, { id: 'field', tilt: 27, metal: SILVER }],
  large: [{ id: 'voice', tilt: -76, metal: BRASS }, { id: 'market', tilt: -44, metal: BRASS }, { id: 'field', tilt: 27, metal: SILVER }],
}
const LOOK: Record<Size, { ring: number; gap: number; tongue: number }> = { small: { ring: 11, gap: 0, tongue: 1.7 }, middle: { ring: 7.4, gap: 5, tongue: 1.35 }, large: { ring: 4.6, gap: 2.1, tongue: 1 } }
export const REACH: Record<Size, number> = { small: 88, middle: 91, large: 95 }

const rad = (a: number) => (a * Math.PI) / 180, f = (n: number) => +n.toFixed(2), UP = rad(14), C = Math.cos(UP), S = Math.sin(UP), LIP = 13.2, TOP = 93.4, EDGE = 61.4
const BUD: Pt[] = [[71.4, 15.2], [74.5, 14.3], [79, 12.4], [83, 9.4], [86.6, 5.6], [89.2, 2.3], [90.6, 0.9], [92.4, 0.45], [TOP, 0.08]]
const LEVELS = [13.2, 14.6, 16.2, 18.5, 21.5, 25, 29.5, 35, 41, 48, 54, 58.5, 62, 64.6, 67, 69.4, 72, 75, 79, 83, 86.6, 89.2, 91, 93.4]
const mix = (a: string, b: string, t: number) => `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('')}`

export function halves(o: Orbit, tilt: number, metal: Metal) {
  const t = rad(tilt), across = o.axis === 'east-west', ry = Math.max(0.01, o.r * (across ? Math.abs(Math.sin(UP - t)) : Math.cos(t) * S)), a = across ? 0 : Math.atan2(Math.sin(t), Math.cos(t) * C), over = !across || Math.sin(UP - t) >= 0
  const x = f(o.r * Math.cos(a)), y = f(o.r * Math.sin(a)), arc = (top: boolean) => `M${-x} ${-y}A${o.r} ${f(ry)} ${f((a * 180) / Math.PI)} 0 ${top ? 1 : 0} ${x} ${y}`, reach = Math.max(5, ry * 0.62), to = (up: number) => [f(Math.sin(a) * reach * up), f(-Math.cos(a) * reach * up)]
  return { front: arc(over), back: arc(!over), near: to(over ? 1 : -1), far: to(over ? -1 : 1), end: [x, y], dark: mix(metal[2], metal[1], (ry / o.r) ** 6) }
}

const line = (stops: [number | string, string, number?][]) => stops.map(([at, colour, alpha]) => `<stop offset="${at}" stop-color="${colour}"${alpha === undefined ? '' : ` stop-opacity="${alpha}"`}/>`).join('')
const flat = (id: string, to: number[], stops: string, from = [0, 0]) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${from[0]}" y1="${from[1]}" x2="${to[0]}" y2="${to[1]}">${stops}</linearGradient>`

export function drawMark(g: Great, size: Size, id = 'b') {
  const { ring, gap, tongue } = LOOK[size], fine = size === 'large', mid = g.sphere.y * C, curve = [...g.profile.filter(([y]) => y <= 69.6), ...BUD], P = (x: number, y: number) => `${f(x)} ${f(mid - y)}`
  const at = (y: number) => { let i = 0; while (i < curve.length - 2 && curve[i + 1][0] < y) i++; const [a, b] = [curve[i], curve[i + 1]]; return a[1] + ((b[1] - a[1]) * (y - a[0])) / (b[0] - a[0]) }
  const seen = (y: number) => { const a = Math.max(LIP, y - 0.6), b = Math.min(TOP, y + 0.6); return Math.asin(Math.max(-1, Math.min(1, ((at(a) - at(b)) / (b - a)) * (S / C)))) }
  const smooth = (p: Pt[]) => p.slice(0, -1).reduce((d, b, i) => { const a = p[Math.max(0, i - 1)], c = p[i + 1], e = p[Math.min(p.length - 1, i + 2)]; return `${d}C${P(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6)} ${P(c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6)} ${P(...c)}` }, `M${P(...p[0])}`)
  const closed = (a: Pt[], b: Pt[]) => `${smooth(a)}L${smooth(b).slice(1)}Z`, right = LEVELS.map((y): Pt => { const p = seen(y), r = at(y); return [r * Math.cos(p), y * C + r * S * Math.sin(p)] }), body = closed(right, right.map(([x, y]): Pt => [-x, y]).reverse())
  const sill = f(mid - LIP * C), out: string[] = [], back: string[] = [], front: string[] = []
  const defs = [
    `<path id="${id}-o" d="${body}"/>`,
    flat(`${id}-m`, [60, 0], fine ? line([[0, '#6d4517'], [0.1, '#a87630'], [0.27, '#f7dc98'], [0.36, '#eec473'], [0.56, '#b47f35'], [0.8, '#6e4518'], [0.93, '#94682c'], [1, '#5a3711']]) : line([[0, '#d99a3c'], [0.3, '#ffe9a8'], [0.6, '#e8b04e'], [1, '#a8691f']]), [-60, 0]),
    `<radialGradient id="${id}-t" cx=".38" cy=".34" r=".78">${line([[0, '#fff1c2'], [0.2, '#ffb45c'], [0.52, '#e4502a'], [1, '#7f1a0e']])}</radialGradient>`,
  ]
  if (size !== 'small') defs.push(`<radialGradient id="${id}-i" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="60" gradientTransform="matrix(1 0 0 .34 0 ${f(sill - 5)})">${line([[0, '#fff0b8'], [0.22, '#f6b750'], [0.5, '#a4491c'], [0.8, '#3d180b'], [1, '#1d0d07']])}</radialGradient>`)
  if (fine) defs.push(flat(`${id}-n`, [0, f(mid - 6)], line([[0, '#fff3c8', 0.5], [0.3, '#7a4a18', 0], [0.72, '#3a1f0a', 0.3], [0.9, '#ffdf9a', 0.18]]), [0, f(mid - TOP)]))
  POSE[size].forEach((q, i) => {
    const h = halves(g.orbits.find((o) => o.id === q.id)!, q.tilt, q.metal), use = (k: string, stroke: string, w: number, more = '') => `<use href="#${id}-${k}${i}" stroke="${stroke}" stroke-width="${f(w)}"${more}/>`
    defs.push(`<path id="${id}-f${i}" d="${h.front}"/><path id="${id}-k${i}" d="${h.back}"/>`, flat(`${id}-lf${i}`, h.near, line([[0, q.metal[1]], [1, q.metal[0]]])), flat(`${id}-lk${i}`, h.far, line([[0, q.metal[1]], [1, h.dark]])))
    if (fine) defs.push(flat(`${id}-s${i}`, h.end, line([[0.04, '#fff', 0], [0.22, '#fffbe9', 0.85], [0.42, '#fff', 0], [0.72, '#fff', 0.28], [0.96, '#2a1408', 0.3]]), h.end.map((v) => -v)))
    for (const [to, k, far] of [[back, 'k', true], [front, 'f', false]] as const) {
      if (gap) to.push(use(k, INK, ring + gap)); to.push(use(k, `url(#${id}-l${k}${i})`, ring)); if (!fine) continue
      if (!far) to.push(use(k, `url(#${id}-s${i})`, ring)); to.push(use(k, '#20120a', ring * 0.5, ` stroke-opacity="${far ? 0.8 : 0.92}"`), use(k, far ? '#b98a45' : '#ffe9b0', ring * 0.25, ` stroke-linecap="round" stroke-dasharray="${f(ring * 0.02)} ${f(ring * 0.62)}"`))
    }
  })
  out.push(`<use href="#${id}-o" fill="url(#${id}-m)"${size === 'small' ? '' : ` stroke="${INK}" stroke-width="2" stroke-linejoin="round"`}/>`)
  if (fine) {
    out.push(`<use href="#${id}-o" fill="url(#${id}-n)"/>`)
    const over = (y: number) => { const r = at(y) + 0.2, p = seen(y), x = r * Math.cos(p), h = y * C + r * S * Math.sin(p); return `M${P(-x, h)}A${f(r)} ${f(r * S)} 0 0 1 ${P(x, h)}` }, bands = [20.8, 29.8, 36.9, 43.4, 53, 61.6]
    out.push(`<path d="${bands.map(over).join('')}" fill="none" stroke="#4a2a0d" stroke-opacity=".75" stroke-width=".9"/><path d="${bands.map((y) => over(y - 0.9)).join('')}" fill="none" stroke="#fff0bf" stroke-opacity=".7" stroke-width=".7"/>`)
    const leaf = (az: number, wide: number, top: number, off: number, curl: number) => { const L: Pt[] = [], R: Pt[] = []; for (let i = 0; i <= 12; i++) { const t = i / 12, y = 69.4 + (top - 69.4) * t, r = at(Math.min(y, TOP)) + off + curl * Math.max(0, (t - 0.62) / 0.38) ** 1.6, h = (t < 0.42 ? 1 : Math.max(1 - ((t - 0.42) / 0.58) ** 2.1, 0) ** 0.72) * wide; for (const [to, s] of [[L, -1], [R, 1]] as const) { const q = rad(az + s * h); to.push([r * Math.sin(q), y * C + r * S * Math.cos(q)]) } } return closed(L, R.reverse()) }
    out.push(`<g fill="url(#${id}-m)" stroke="#3b1f0a" stroke-width=".8" stroke-linejoin="round">${[-67.5, 67.5, 0, -22.5, 22.5].map((az) => `<path d="${az ? leaf(az, 20.6, 88, 1.1, 2.6) : leaf(0, 21, 91, -0.3, 0.5)}"/>`).join('')}</g>`)
    const panes: string[] = []; for (const [y, n, h] of [[39.2, 40, 2.6], [46.4, 36, 2.6], [50, 34, 1.5], [24.8, 52, 1.6]]) for (let i = 0; i < n; i++) { const a = rad(((i + 0.5) / n) * 360), z = Math.sin(a), x = Math.cos(a), r = at(y), w = 1.5 * Math.max(0.25, z); if (z > Math.sin(seen(y)) + 0.12) panes.push(`M${P(r * x - w / 2, y * C + r * S * z)}v${f(-h * 0.6)}q${f(w / 2)} ${f(-h * 0.6)} ${f(w)} 0v${f(h * 0.6)}z`) }
    out.push(`<path d="${panes.join('')}" fill="#fff2c0"/>`)
  }
  const mouth = (r: number, more: string) => `<ellipse cy="${sill}" rx="${r}" ry="${f(r * S)}" ${more}/>`, r = 8.8 * tongue, hang = f(mid + 1.6 + (r - 8.8) * 0.4), top = f(sill - 11)
  out.push(mouth(EDGE - 0.4, `fill="${size === 'small' ? INK : `url(#${id}-i)`}"`), mouth(EDGE - 0.6, `fill="none" stroke="url(#${id}-m)" stroke-width="3"`), size === 'small' ? '' : mouth(EDGE + 1.2, `fill="none" stroke="${INK}" stroke-width=".9"`))
  out.push(`<path d="M0 ${top}V${f(hang - r)}" stroke="${INK}" stroke-width="${f(4.6 * tongue)}"/><path d="M0 ${top}V${f(hang - r)}" stroke="#e9c67c" stroke-width="${f(2.6 * tongue)}"/><circle cy="${hang}" r="${f(r)}" fill="url(#${id}-t)" stroke="${INK}" stroke-width="1.4"/>${fine ? `<ellipse cy="${f(hang - r * 0.97)}" rx="${f(r * 0.46)}" ry="${f(r * 0.2)}" fill="#f2d18a" stroke="${INK}" stroke-width=".8"/>` : ''}`)
  return { defs: defs.join(''), body: `<g fill="none">${back.join('')}</g>${out.join('')}<g fill="none">${front.join('')}</g>` }
}

export function ground(half: number, round: number, id = 'g') {
  const box = `x="${-half}" y="${-half}" width="${2 * half}" height="${2 * half}" rx="${f(half * round)}"`
  return { defs: `<linearGradient id="${id}-n" x1="0" y1="0" x2="0" y2="1">${line([[0, '#1a2038'], [0.55, '#2b2440'], [1, '#5a3340']])}</linearGradient><radialGradient id="${id}-w" gradientUnits="userSpaceOnUse" cx="0" cy="12" r="${f(half * 0.95)}">${line([[0, '#ffb066', 0.42], [0.45, '#d9743f', 0.16], [1, '#d9743f', 0]])}</radialGradient>`, body: `<rect ${box} fill="url(#${id}-n)"/><rect ${box} fill="url(#${id}-w)"/>` }
}
