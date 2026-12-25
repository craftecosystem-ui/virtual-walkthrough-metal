import fs from 'node:fs'
const here = new URL('.', import.meta.url)
const WAY = [
  [0, [-21, 28.5, 53], 30, -4], [4, [-18.6, 27.6, 54.2], 27, -4], [8, [-15.4, 26.2, 56.6], 20, -3],
  [11, [-12, 24.4, 60.6], -10, 0], [14, [-8, 21, 66.4], -62, 4], [17, [-3.6, 15, 72.4], -112, 3], [19.5, [-1, 9.4, 76.6], -148, 0], [22, [0, 5.6, 83.4], -173, -3],
  [24.5, [0, 5.1, 95], -180, -3], [28.5, [0, 5, 114], -180, -2], [32.5, [0, 4.1, 132], -180, -1], [36, [0, 2.4, 144.5], -181, 1], [38, [0, 1.75, 148.6], -189, 3],
  [40, [0, 1.62, 150], -206, 5], [43, [0, 1.62, 150], -245, 8], [46, [0, 1.62, 150], -290, 11], [49, [0, 1.62, 150], -334, 12], [51.5, [0, 1.62, 150], -356, 12], [53, [0, 1.62, 150], -360, 12], [59, [0, 1.62, 150], -360, 12],
]
const SAY = [[8, 0], [15, 1], [24.5, 2], [37.5, 3], [51.5, 4]]
const LAST = WAY.at(-1)[0]
const slope = (T, V, i) => { const n = T.length; if (i === 0 || i === n - 1) return 0; const a = (V[i] - V[i - 1]) / (T[i] - T[i - 1]), b = (V[i + 1] - V[i]) / (T[i + 1] - T[i]); if (a * b <= 0) return 0; const h0 = T[i] - T[i - 1], h1 = T[i + 1] - T[i]; return (3 * (h0 + h1)) / ((2 * h1 + h0) / a + (h1 + 2 * h0) / b) }
const T = WAY.map((k) => k[0]), track = (f) => { const V = WAY.map(f), M = V.map((_, i) => slope(T, V, i)); return (t) => { let i = 0; while (i < T.length - 2 && T[i + 1] <= t) i++; const h = T[i + 1] - T[i], s = (t - T[i]) / h, a = s * s, b = a * s; return (2 * b - 3 * a + 1) * V[i] + (b - 2 * a + s) * h * M[i] + (3 * a - 2 * b) * V[i + 1] + (b - a) * h * M[i + 1] } }
const X = track((k) => k[1][0]), Y = track((k) => k[1][1]), Z = track((k) => k[1][2]), A = track((k) => k[2]), P = track((k) => k[3])
const times = [...new Set([...Array.from({ length: 54 }, (_, i) => i), 56, LAST, ...SAY.map((s) => s[0])])].sort((a, b) => a - b).filter((t, i, l) => !i || t - l[i - 1] >= 0.5), r = (v) => +v.toFixed(3) || 0
const keys = times.map((t) => { const a = (A(t) * Math.PI) / 180, p = (P(t) * Math.PI) / 180, at = [X(t), Y(t), Z(t)], far = 30, say = SAY.find((s) => s[0] === t); return `  { t: ${t}, p: [${at.map(r).join(', ')}], l: [${[at[0] + Math.sin(a) * Math.cos(p) * far, at[1] + Math.sin(p) * far, at[2] - Math.cos(a) * Math.cos(p) * far].map(r).join(', ')}]${t === 0 ? ", hour: 'gold'" : ''}${say ? `, say: FILM[${say[1]}]` : ''} },` })
const f = new URL('src/metal/content/film.ts', here), rest = fs.readFileSync(new URL('film-rest.ts.txt', here), 'utf8')
fs.writeFileSync(f, `import { FILM } from '../i18n/en'\nimport type { FilmStop } from './types'\n\nexport const FILM_STOPS: FilmStop[] = [\n${keys.join('\n')}\n]\n${rest}`)
console.log(keys.length, 'keys,', LAST, 'seconds')
