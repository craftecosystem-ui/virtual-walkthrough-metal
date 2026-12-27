import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '../..'), out = path.join(root, 'public/map')
const PLAN = JSON.parse(fs.readFileSync(path.join(root, 'src/metal/world/drawn.json'), 'utf8'))
const REACH = { crown: 28, lamp: 31, sky: 32, body: 32.5, voice: 33.5, field: 33.5, market: 31, house: 31, mouth: 67.5, fire: 28.5 }
const CHAIN = 158

const NIELLO = '#1d1512', LINE = '#4a2f14', PALE = '#f6dfa6', DEEP = '#a77b3a', BRASS = '#d9ae58', RED = '#c3301c', SILL = '#d8cfbf'
const O = [0, 0], rad = (a) => (a * Math.PI) / 180
const f = (n) => { const s = String(Math.round(n * 100) / 100); return s === '-0' ? '0' : s.replace(/^(-?)0\./, '$1.') }
const at = (c, r, az) => [c[0] + r * Math.sin(rad(az)), c[1] - r * Math.cos(rad(az))]
const steps = (a, b, n) => [...Array(n + 1)].map((_, i) => a + ((b - a) * i) / n)
const attrs = (o = {}) => Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) => ` ${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}="${typeof v === 'number' ? f(v) : v}"`).join('')
const pair = (x, y) => `${f(x)}${y < 0 && !f(y).startsWith('0') ? '' : ' '}${f(y)}`
const line = (q) => { let [x, y] = q[0].map((n) => Math.round(n * 100) / 100), s = `M${pair(x, y)}l`; const l = []; for (const p of q.slice(1)) { const X = Math.round(p[0] * 100) / 100, Y = Math.round(p[1] * 100) / 100; if (X === x && Y === y) continue; l.push(pair(X - x, Y - y)); x = X; y = Y } return s + l.join(' ').replace(/ -/g, '-') }
const shape = (q) => `${line(q)}z`
const ringed = (r, c = O) => `M${pair(c[0] - r, c[1])}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0z`
const draw = (d, o) => `<path d="${Array.isArray(d) ? d.join('') : d}"${attrs(o)}/>`
const disc = (r, o, c = O) => `<circle${c[0] ? ` cx="${f(c[0])}"` : ''}${c[1] ? ` cy="${f(c[1])}"` : ''} r="${f(r)}"${attrs(o)}/>`
const sector = (r0, r1, a0, a1) => { const p = at(O, r1, a0), q = at(O, r1, a1), s = at(O, r0, a1), t = at(O, r0, a0), big = Math.abs(a1 - a0) > 180 ? 1 : 0; return `M${pair(...p)}A${f(r1)} ${f(r1)} 0 ${big} 1 ${pair(...q)}L${pair(...s)}A${f(r0)} ${f(r0)} 0 ${big} 0 ${pair(...t)}z` }
const strip = (a, b, w) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [((b[1] - a[1]) / L) * (w / 2), (-(b[0] - a[0]) / L) * (w / 2)]; return [[a[0] + n[0], a[1] + n[1]], [b[0] + n[0], b[1] + n[1]], [b[0] - n[0], b[1] - n[1]], [a[0] - n[0], a[1] - n[1]]] }
const about = (q, c, k) => q.map(([x, z]) => [c[0] + (x - c[0]) * k, c[1] + (z - c[1]) * k])

const rooms = (level) => PLAN.rooms.filter((r) => r.level === level)
const roomOf = (id) => PLAN.rooms.find((q) => q.id === id)
const inside = (q, [x, z]) => { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) { const [a, b] = q[i], [d, e] = q[j]; if (b > z !== e > z && x < ((d - a) * (z - b)) / (e - b) + a) c = !c } return c }
const mix = (a, b, t) => { const p = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)), x = p(a), y = p(b); return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}` }
const ramp = (stops, t) => { for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) { const [a, c] = stops[i - 1], [b, d] = stops[i]; return mix(c, d, (t - a) / (b - a)) } return stops.at(-1)[1] }

const shine = (r, n, stops, glints) => steps(0, 360, n).slice(0, -1).map((a) => { const g = Math.min(1, glints.reduce((s, [az, wide, much]) => { const d = Math.abs(((a - az + 540) % 360) - 180); return s + much * Math.exp(-((d / wide) ** 2)) }, 0)), w = 360 / n; const p = at(O, r, a - w * 0.62), q = at(O, r, a + w * 0.62); return draw(`M0 0L${pair(...p)}A${f(r)} ${f(r)} 0 0 1 ${pair(...q)}z`, { fill: ramp(stops, g) }) }).join('')

const ways = (level) => {
  const i = PLAN.order.indexOf(level), below = PLAN.order[i - 1], g = []
  for (const side of ['west', 'east']) for (const [from, a, b, up] of [[below, 0.53, level === 'crown' ? 0.93 : 0.965, false], [level, 0.035, 0.47, true]]) {
    const leg = PLAN.legs.find((l) => l.from === from && l.side === side); if (!leg) continue
    const n = leg.line.length - 1, on = (t) => { const u = Math.min(n - 1e-6, t * n), k = Math.floor(u), q = u - k; return leg.line[k].map((v, j) => v + (leg.line[k + 1][j] - v) * q) }, w = leg.wide / 2, t = steps(a, b, 44).map(on)
    const edge = (s) => t.map(([az, , r]) => at(O, r + s * w, az))
    g.push(draw(shape([...edge(1), ...edge(-1).reverse()]), { fill: up ? PALE : DEEP, stroke: NIELLO, strokeWidth: 0.24, strokeLinejoin: 'round' }))
    g.push(draw(steps(a, b, 26).slice(1, -1).map((x) => { const [az, , r] = on(x); return line([at(O, r - w * 0.9, az), at(O, r + w * 0.9, az)]) }), { stroke: up ? LINE : NIELLO, strokeWidth: 0.12, opacity: up ? 0.45 : 0.4, fill: 'none' }))
  }
  return g.join('')
}

const shaft = () => [disc(11.1, { fill: PALE, stroke: NIELLO, strokeWidth: 0.22 }), draw(ringed(10.8), { fill: 'none', stroke: LINE, strokeWidth: 0.34, strokeDasharray: '.42 .52' }), disc(10.5, { fill: '#2a1c12' }), draw([6.2, 8.4].map((r) => ringed(r)), { fill: 'none', stroke: '#6a4a24', strokeWidth: 0.09 }), draw([0, 45, 90, 135].map((a) => line([at(O, 10.3, a), at(O, 10.3, a + 180)])), { fill: 'none', stroke: '#6a4a24', strokeWidth: 0.09 })].join('')
const post = () => disc(1.5, { fill: BRASS, stroke: '#fff0c4', strokeWidth: 0.14 }) + disc(0.62, { fill: NIELLO })
const inlay = { fill: 'url(#s)', stroke: NIELLO, strokeWidth: 0.3, strokeLinejoin: 'round' }
const silver = (R) => `<linearGradient id="s" gradientUnits="userSpaceOnUse" x1="${f(-R * 0.7)}" y1="${f(-R * 0.7)}" x2="${f(R * 0.7)}" y2="${f(R * 0.7)}"><stop offset="0" stop-color="#e6dfd0"/><stop offset=".5" stop-color="#cbc2b1"/><stop offset="1" stop-color="#a89e8c"/></linearGradient>`

const ringPlate = (id) => {
  const all = rooms(id), g = [], leg = PLAN.legs.filter((l) => l.from === id || l.to === id).flatMap((l) => l.line.filter((p) => (l.from === id ? p[0] % 180 < 80 : p[0] % 180 > 100 || p[0] % 180 === 0))), dark = Math.max(...leg.map((p) => p[2])) + 2.1
  g.push(disc(dark + 0.34, { fill: '#fff0c4', opacity: 0.55 }), disc(dark, { fill: NIELLO }), ways(id))
  g.push(draw(all.filter((r) => r.way && !r.ramp).map((r) => shape(r.p)), inlay))
  g.push(draw(all.filter((r) => !r.way).map((r) => shape(r.p)), inlay))
  g.push(draw(PLAN.doors.filter((d) => d.level === id).map((d) => shape(strip(d.p, d.q, d.w - 0.3))), { fill: SILL }))
  g.push(shaft(), post())
  return g.join('')
}

const crownPlate = () => {
  const all = rooms('crown'), hall = all.find((r) => r.id === 'crown'), g = [disc(17.2, { fill: '#fff0c4', opacity: 0.55 }), disc(16.9, { fill: NIELLO }), ways('crown')]
  g.push(draw(all.filter((r) => r.way && !r.ramp).map((r) => shape(r.p)), { ...inlay, strokeWidth: 0.2 }), draw(shape(hall.p), { ...inlay, strokeWidth: 0.2 }))
  g.push(draw(PLAN.doors.filter((d) => d.level === 'crown').map((d) => shape(strip(d.p, d.q, d.w - 0.3))), { fill: SILL }))
  g.push(draw(steps(0, 7, 7).map((i) => { const a = 22.5 + i * 45; return shape([...steps(-19.5, 19.5, 14).map((b) => at(O, 11.9, a + b)), ...steps(19.5, -19.5, 14).map((b) => at(O, 10.9 - 0.7 * (1 - (b / 19.5) ** 2), a + b))]) }), { fill: BRASS, stroke: NIELLO, strokeWidth: 0.12 }))
  g.push(draw([5.2, 7.2, 9.2].map((r) => ringed(r)), { fill: 'none', stroke: '#8a7f6c', strokeWidth: 0.07 }))
  g.push(disc(4.45, { fill: PALE, stroke: NIELLO, strokeWidth: 0.14 }), draw(steps(0, 330, 11).map((a) => { const p = at(O, 1.7, a), q = at(O, 4.1, a + 15), s = at(O, 4.1, a - 15); return `M${pair(...p)}Q${pair(...at(O, 3.4, a + 16))} ${pair(...at(O, 4.15, a))}Q${pair(...at(O, 3.4, a - 16))} ${pair(...p)}`; }), { fill: 'none', stroke: DEEP, strokeWidth: 0.1 }), disc(1.5, { fill: RED, stroke: '#fff0c4', strokeWidth: 0.16 }))
  return g.join('')
}

const METAL = { copper: ['#e0906a', '#bd6440', '#8f4428'], bronze: ['#cda055', '#a97c3a', '#7b5622'], brass: ['#f6dd8a', '#e0b84e', '#b48a2c'], thread: ['#dcb877', '#bd9450', '#8d6930'], iron: ['#8b8e96', '#666972', '#474a52'], bidri: ['#3d3f4b', '#282934', '#191a22'], silver: ['#f4efe4', '#d9d2c5', '#a9a294'], gold: ['#ffe27a', '#f0bf37', '#c08d16'] }
const bellPlate = (b) => {
  const r = roomOf(b.id), c = b.centre, m = METAL[b.id], dark = b.id === 'bidri' || b.id === 'iron', ink = dark ? '#e9ecec' : NIELLO, q = (k) => shape(about(r.p, c, k)), g = []
  g.push(`<radialGradient id="${b.id}" gradientUnits="userSpaceOnUse" cx="${f(c[0] - 4)}" cy="${f(c[1] - 5)}" r="17"><stop offset="0" stop-color="${m[0]}"/><stop offset=".6" stop-color="${m[1]}"/><stop offset="1" stop-color="${m[2]}"/></radialGradient>`, draw(q(1), { fill: `url(#${b.id})`, stroke: NIELLO, strokeWidth: 0.5, strokeLinejoin: 'round' }))
  const run = (k, w, dash, o = {}) => draw(q(k), { fill: 'none', stroke: ink, strokeWidth: w, ...(dash ? { strokeDasharray: dash } : {}), ...o }), dots = (k, w, gap, o) => run(k, w, `0 ${gap}`, { strokeLinecap: 'round', ...o })
  g.push({
    copper: () => dots(0.91, 0.95, 1.5, { stroke: '#8f4428', opacity: 0.8 }) + dots(0.83, 0.75, 1.5, { stroke: '#f0ae8c', opacity: 0.75 }),
    bronze: () => run(0.92, 0.18) + run(0.88, 0.9, '.2 1.1', { opacity: 0.8 }) + run(0.84, 0.18),
    brass: () => run(0.93, 0.22, undefined, { stroke: '#8a6516' }) + run(0.87, 0.5, undefined, { stroke: '#fff3c0' }) + run(0.82, 0.16, undefined, { stroke: '#8a6516' }),
    thread: () => [0.94, 0.9, 0.86, 0.82].map((k) => run(k, 0.2, undefined, { opacity: 0.7 })).join(''),
    iron: () => run(0.9, 0.14, undefined, { opacity: 0.55 }) + dots(0.86, 0.85, 3.1, { opacity: 0.95 }),
    bidri: () => run(0.92, 0.2) + run(0.87, 0.85, '.9 .55') + run(0.82, 0.2),
    silver: () => run(0.93, 0.16, undefined, { opacity: 0.6 }) + run(0.87, 1.2, '.14 .82', { opacity: 0.6 }) + run(0.81, 0.16, undefined, { opacity: 0.6 }),
    gold: () => dots(0.93, 0.66, 0.95, { stroke: '#8a5f06' }) + dots(0.87, 0.5, 0.95, { stroke: '#fff2b4' }) + run(0.83, 0.14, undefined, { stroke: '#8a5f06' }),
  }[b.id]())
  return g.join('')
}

const mouthPlate = () => {
  const all = rooms('mouth'), lip = rooms('lip'), of = (id) => all.find((r) => r.id === id), g = [], L = PLAN.links.length && lip.find((r) => r.id === 'lip-east'), radii = L.p.map(([x, z]) => Math.hypot(x, z)), r0 = Math.min(...radii), r1 = Math.max(...radii), gate = of('gate'), chain = of('chain'), causeway = of('causeway')
  const deck = PLAN.chain, from = deck.from - 1.6, to = deck.to + 1.2, n = 19, d = (to - from) / n
  g.push(draw(shape(chain.p), { fill: 'url(#s)', stroke: NIELLO, strokeWidth: 0.4 }))
  g.push(draw(steps(0, n - 1, n - 1).map((i) => { const z = from + d * (i + 0.5), h = d * 0.68, w = i % 2 ? 0.75 : 2.5; return `M${pair(-w, z - h + w)}a${f(w)} ${f(w)} 0 0 1 ${f(2 * w)} 0v${f(2 * (h - w))}a${f(w)} ${f(w)} 0 0 1 ${f(-2 * w)} 0z` }), { fill: 'none', stroke: NIELLO, strokeWidth: 1.05 }))
  g.push(draw(steps(0, n - 1, n - 1).map((i) => { const z = from + d * (i + 0.5), h = d * 0.68, w = i % 2 ? 0.75 : 2.5; return `M${pair(-w, z - h + w)}a${f(w)} ${f(w)} 0 0 1 ${f(2 * w)} 0v${f(2 * (h - w))}a${f(w)} ${f(w)} 0 0 1 ${f(-2 * w)} 0z` }), { fill: 'none', stroke: PALE, strokeWidth: 0.6 }))
  g.push(disc(PLAN.start.r + 0.5, { fill: 'url(#s)', stroke: NIELLO, strokeWidth: 0.4 }, [0, PLAN.start.z]), disc(PLAN.start.r - 0.55, { fill: 'none', stroke: NIELLO, strokeWidth: 1.7 }, [0, PLAN.start.z]), disc(PLAN.start.r - 0.55, { fill: 'none', stroke: PALE, strokeWidth: 1.2 }, [0, PLAN.start.z]))
  const hold = all.filter((r) => r.id.startsWith('hold')), spans = hold.filter((r) => r.id.startsWith('hold-bridge')), decks = hold.filter((r) => !spans.includes(r)) // it hangs under the Lip: the walk covers its outer edge, as seen from above
  if (hold.length) {
    g.push(draw(spans.map((r) => shape(r.p)), { ...inlay, strokeWidth: 0.44 }), draw(decks.map((r) => shape(r.p)), { fill: '#b8663f', stroke: NIELLO, strokeWidth: 0.7, strokeLinejoin: 'round' }))
    g.push(draw(steps(-56, 56, 28).map((a) => line([at(O, 51.4, a), at(O, 59, a)])), { stroke: '#e59a72', strokeWidth: 0.3, opacity: 0.75, fill: 'none' }))
  }
  g.push(draw([ringed(r1 + 0.9), ringed(r0 - 0.5)], { fill: NIELLO, fillRule: 'evenodd' }), draw([ringed(r1), ringed(r0)], { fill: PALE, stroke: NIELLO, strokeWidth: 0.24, fillRule: 'evenodd' }))
  g.push(draw(ringed(r1 - 0.8), { fill: 'none', stroke: LINE, strokeWidth: 0.9, strokeDasharray: '.18 1.2', opacity: 0.55 }))
  g.push(draw(lip.filter((r) => r.id.startsWith('span')).map((r) => shape(r.p)), { fill: DEEP, stroke: NIELLO, strokeWidth: 0.3 }))
  g.push(draw(steps(0, 8, 8).map((k) => ringed(0.95, at(O, 63, 236 + k * 8.5))), { fill: RED, stroke: NIELLO, strokeWidth: 0.2 }))
  g.push(draw(steps(0, 10, 10).map((k) => ringed(0.55, at(O, 62.6, 124 - k * 6.8))), { fill: NIELLO }))
  g.push(disc(26.7, { fill: '#fff0c4', opacity: 0.55 }), disc(26.3, { fill: NIELLO }), ways('mouth'))
  const floor = { ...inlay, strokeWidth: 0.44 }
  g.push(draw([shape(causeway.p), ...all.filter((r) => r.way && !r.ramp).map((r) => shape(r.p)), ...lip.filter((r) => r.id.startsWith('landing')).map((r) => shape(r.p)), shape(gate.p)], floor))
  g.push(draw([ringed(21.5), ringed(10.9)], { ...floor, fillRule: 'evenodd' }))
  for (const b of PLAN.bells) g.push(bellPlate(b))
  g.push(draw(PLAN.doors.filter((q) => q.level === 'mouth' && ![q.a, q.b].some((x) => x === 'chain' || x === 'start')).map((q) => shape(strip(...sill(q), q.w - 0.4))), { fill: SILL }))
  g.push(draw(PLAN.solids.filter((s) => s.level === 'mouth').map((s) => shape(s.p)), { fill: BRASS, stroke: NIELLO, strokeWidth: 0.3 }))
  g.push(draw([13.4, 19.2].map((r) => ringed(r)), { fill: 'none', stroke: '#8a7f6c', strokeWidth: 0.1 }), shaft(), post())
  return g.join('')
}

const sill = (d) => { const [a, b, bell] = PLAN.bells.some((k) => k.id === d.a) ? [d.q, d.p, d.a] : [d.p, d.q, d.b]; if (!PLAN.bells.some((k) => k.id === bell)) return [a, b]; const poly = roomOf(bell).p, on = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], L = Math.hypot(b[0] - a[0], b[1] - a[1]); let t = 0; while (t < 1 && !inside(poly, on(t))) t += 0.01; return [a, on(Math.min(1, t + 1.5 / L))] }

const file = (box, body, defs = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.map(f).join(' ')}">${defs}${body}</svg>\n`
const plate = (id) => { const R = REACH[id], body = id === 'mouth' ? mouthPlate() : id === 'crown' ? crownPlate() : ringPlate(id); return file([-R, -R, 2 * R, id === 'mouth' ? R + CHAIN : 2 * R], body, silver(R)) }

const FIELDS = { count: 10, half: 16.6, r0: 86.4, r1: 96.1 }
const casing = () => {
  const R = 100, inner = 84.5, g = [], stops = [[0, '#8a6026'], [0.35, '#b98a3f'], [0.7, '#e2bd70'], [1, '#fff0bd']], gleam = [[318, 26, 1], [138, 24, 0.62], [48, 15, 0.3], [228, 15, 0.26]]
  const half = [[29, 95.4], [27.5, 99], [26, 103.4], [22.6, 105.2], [18.8, 104.7], [16.4, 106.4], [16, 109.6], [13.2, 111.2], [9.6, 110.8], [7.6, 112.8], [6.4, 116.4], [3.4, 119.6], [0, 122.6]], q = [...half.map(([x, y]) => [-x, -y]), ...half.slice(0, -1).reverse().map(([x, y]) => [x, -y])]
  g.push(`<linearGradient id="t" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffeeb8"/><stop offset=".45" stop-color="#cc9c4a"/><stop offset="1" stop-color="#7d5620"/></linearGradient>`)
  g.push(disc(8.6, { fill: 'none', stroke: '#5b3b14', strokeWidth: 3.6 }, [0, -128.4]), disc(8.6, { fill: 'none', stroke: 'url(#t)', strokeWidth: 2.7 }, [0, -128.4]), disc(8.1, { fill: 'none', stroke: '#fff3cd', strokeWidth: 0.4, opacity: 0.9 }, [0, -128.4]))
  g.push(draw(shape(q), { fill: 'url(#t)', stroke: '#5b3b14', strokeWidth: 0.9, strokeLinejoin: 'round' }), draw(shape(about(q, [0, -104], 0.88)), { fill: 'none', stroke: '#fff3cd', strokeWidth: 0.4, opacity: 0.8, strokeLinejoin: 'round' }))
  g.push(draw([[-15.6, -100.6], [15.6, -100.6]].map((c) => shape(steps(0, 354, 59).map((a) => at(c, 2.9 * (0.72 + 0.28 * Math.abs(Math.cos(rad(a * 2)))), a)))), { fill: '#24160c', stroke: '#fff0c4', strokeWidth: 0.35 }))
  g.push(draw(shape([[-7.6, -101.6], [-6.4, -105.8], [-3.2, -108.6], [0, -112], [3.2, -108.6], [6.4, -105.8], [7.6, -101.6], [3.6, -102.4], [0, -104.4], [-3.6, -102.4]]), { fill: '#24160c', stroke: '#fff0c4', strokeWidth: 0.35, strokeLinejoin: 'round' }))
  g.push(disc(R + 0.7, { fill: '#5b3b14' }), shine(R, 120, stops, gleam), disc(R - 0.45, { fill: 'none', stroke: '#fff3cd', strokeWidth: 0.7, opacity: 0.85 }))
  const tick = (every, a, b) => draw(steps(0, 360 - every, 360 / every - 1).map((x) => line([at(O, a, x), at(O, b, x)])), { stroke: '#4a2f14', strokeWidth: 0.24, fill: 'none', opacity: 0.85 })
  g.push(tick(2, 99, 97.5), tick(10, 99, 96.9), draw([ringed(97.1), ringed(85.8)], { fill: 'none', stroke: '#4a2f14', strokeWidth: 0.22 }))
  g.push(draw(steps(0, FIELDS.count - 1, FIELDS.count - 1).map((i) => sector(FIELDS.r0, FIELDS.r1, i * 36 - FIELDS.half, i * 36 + FIELDS.half)), { fill: '#24180e', stroke: '#5b3b14', strokeWidth: 0.9, strokeLinejoin: 'round' }), draw(steps(0, FIELDS.count - 1, FIELDS.count - 1).map((i) => sector(FIELDS.r0, FIELDS.r1, i * 36 - FIELDS.half, i * 36 + FIELDS.half)), { fill: 'none', stroke: '#f3d48d', strokeWidth: 0.3, strokeLinejoin: 'round' }))
  g.push(draw(steps(0, 9, 9).map((i) => ringed(0.95, at(O, 91.2, i * 36 + 18))), { fill: '#fff0c4', stroke: '#4a2f14', strokeWidth: 0.35 }))
  g.push(draw([ringed(R - 14.6), ringed(inner)], { fill: '#1b110a', fillRule: 'evenodd' }))
  const all = g.join(''), body = `<mask id="m"><rect x="-102" y="-142" width="204" height="246" fill="#fff"/><circle r="${inner}" fill="#000"/></mask><g mask="url(#m)">${all}</g>`
  return file([-101, -139, 202, 240], body)
}

const section = () => {
  const P = PLAN.profile, dome = [[14.3, 74.5], [12.4, 79], [9.4, 83], [5.6, 86.6], [2.3, 89.2], [0.5, 92.4]], right = [...P.filter((_, i) => i % 6 === 0 || i === P.length - 1).map(([y, r]) => [r, y]), ...dome], half = [...right.map(([r, y]) => [-r, -y]), ...[...right].reverse().map(([r, y]) => [r, -y])]
  const wall = P.filter((_, i) => i % 6 === 0 || i === P.length - 1).map(([y, r]) => [r - 1.9, y]), hollow = [...wall.map(([r, y]) => [-r, -y]), ...[...wall].reverse().map(([r, y]) => [r, -y])], g = []
  g.push(`<linearGradient id="b" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7f5a25"/><stop offset=".24" stop-color="#e9c67c"/><stop offset=".5" stop-color="#b98838"/><stop offset=".8" stop-color="#8a6128"/><stop offset="1" stop-color="#5b3b14"/></linearGradient>`)
  g.push(draw(shape(half), { fill: 'url(#b)', stroke: '#5b3b14', strokeWidth: 0.7, strokeLinejoin: 'round' }), draw(shape(hollow), { fill: '#23170f' }))
  g.push(draw(shape([[-25.4, 11.5], [-25.4, -14.4], [25.4, -14.4], [25.4, 11.5], [15, 14.6], [0, 16.4], [-15, 14.6]]), { fill: '#3a2614', stroke: '#8a6128', strokeWidth: 0.7, strokeLinejoin: 'round' }))
  g.push(draw(shape([[-27.4, -14], [-29.4, -56], [-12.6, -66.2], [12.6, -66.2], [29.4, -56], [27.4, -14]]), { fill: '#3a2614', stroke: '#8a6128', strokeWidth: 0.6, strokeLinejoin: 'round' }))
  g.push(draw(shape([[-2, -92], [-1.2, -96], [0, -98.4], [1.2, -96], [2, -92]]), { fill: '#e9c67c', stroke: '#5b3b14', strokeWidth: 0.5 }))
  return file([-66, -100, 132, 119], g.join(''))
}

const files = { ...Object.fromEntries(Object.keys(REACH).map((id) => [id, plate(id)])), case: casing(), bell: section() }
fs.mkdirSync(out, { recursive: true })
for (const [name, text] of Object.entries(files)) { fs.writeFileSync(path.join(out, `${name}.svg`), text); console.log(name.padEnd(8), `${(text.length / 1024).toFixed(1)} kB`) }
