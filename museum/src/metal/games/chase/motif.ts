/** The two drawings, ours: a flower of six petals and a twig with five leaves. In millimetres, seen from the front, y up. */
export type P = readonly [number, number]
export type Motif = 'flower' | 'leaf'
export interface Line { pts: P[]; /** a vein runs over the raised part, an outline round it */ vein: boolean }
export interface Drawing { parts: P[][]; high: number[]; lines: Line[] }
const TAU = Math.PI * 2
const turn = ([x, y]: P, a: number): P => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]
/** Points at even steps along a line. */
export function even(l: readonly P[], step: number, closed = false): P[] {
  const q = closed ? [...l, l[0]] : l, out: P[] = [q[0]]; let left = step
  for (let i = 1; i < q.length; i++) { let [x, y] = q[i - 1]; const [u, v] = q[i]; let d = Math.hypot(u - x, v - y); while (d >= left) { x += ((u - x) * left) / d; y += ((v - y) * left) / d; out.push([x, y]); d = Math.hypot(u - x, v - y); left = step } left -= d }
  if (closed && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) < step * 0.4) out.pop(); return out
}
/** A petal that grows out along +x: narrow at the foot, broad and a little notched at the end. */
function petal(): P[] { const up: P[] = []; for (let i = 0; i <= 44; i++) { const t = i / 44, a = t * Math.PI, x = 23.6 - 14.6 * Math.cos(a) - 1.5 * Math.exp(-(((Math.PI - a) / 0.3) ** 2)), w = 11.4 * Math.sin(a) ** 0.78 * (0.62 + 0.38 * smooth((x - 9) / 16)); up.push([x, w]) } return [...up, ...up.slice(1, -1).reverse().map(([x, y]): P => [x, -y])] }
const smooth = (t: number) => { const k = t < 0 ? 0 : t > 1 ? 1 : t; return k * k * (3 - 2 * k) }
/** A leaf from its foot along +x, bent to one side, with a tip. */
function leaf(long: number, wide: number, bend: number): { edge: P[]; rib: P[]; veins: P[][] } {
  const mid = (t: number): P => [t * long, bend * Math.sin(t * Math.PI * 0.9) * long], half = (t: number) => wide * Math.sin(Math.PI * t ** 0.78) ** 0.92 * (1 - 0.12 * t), side = (t: number, k: number): P => { const [x, y] = mid(t), [u, v] = mid(t + 0.01), l = Math.hypot(u - x, v - y); return [x - ((v - y) / l) * k * half(t), y + ((u - x) / l) * k * half(t)] }, edge: P[] = []
  for (let i = 0; i <= 40; i++) edge.push(side(i / 40, 1)); for (let i = 39; i > 0; i--) edge.push(side(i / 40, -1)); const rib: P[] = []; for (let i = 2; i <= 36; i++) rib.push(mid(i / 40)); const veins: P[][] = []
  for (const at of [0.26, 0.46, 0.66]) for (const k of [1, -1]) { const v: P[] = []; for (let i = 0; i <= 8; i++) v.push(side(at + (i / 8) * 0.13, (i / 8) * 0.72 * k)); veins.push(v) } return { edge, rib, veins }
}
function flower(): Drawing {
  const parts: P[][] = [], high: number[] = [], lines: Line[] = []; for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + Math.PI / 6, p = petal().map((q) => turn(q, a)); parts.push(p); high.push(3.3); for (const s of [-1, 0, 1]) lines.push({ vein: true, pts: even(Array.from({ length: 9 }, (_, k): P => turn([14.5 + k * (s ? 1.75 : 2.1), s * (1.8 + k * 0.42)], a)), 1) }) }
  parts.push(Array.from({ length: 48 }, (_, i): P => [7 * Math.cos((i / 48) * TAU), 7 * Math.sin((i / 48) * TAU)])); high.push(2.9); return { parts, high, lines: [...parts.map((p) => ({ vein: false, pts: even(p, 1, true) })), ...lines] }
}
function twig(): Drawing {
  const parts: P[][] = [], high: number[] = [], lines: Line[] = [], put = (x: number, y: number, a: number, long: number, wide: number, bend: number) => { const l = leaf(long, wide, bend), at = (p: P): P => { const [u, v] = turn(p, a); return [u + x, v + y] }; parts.push(l.edge.map(at)); high.push(wide > 8 ? 3.5 : 3); lines.push({ vein: true, pts: even(l.rib.map(at), 1) }); for (const v of l.veins) lines.push({ vein: true, pts: even(v.map(at), 1) }) }
  put(-1.4, 1, 1.52, 39, 10.6, -0.05); put(1.7, -8.6, 0.5, 38, 8.4, 0.07); put(-3.9, -7.6, 2.7, 37, 8.4, -0.07); put(0.7, -23.4, 0.02, 35, 7.4, 0.08); put(-5.3, -22.4, 3.1, 34, 7.2, -0.08)
  const stem: P[] = []; for (let i = 0; i <= 24; i++) { const t = i / 24; stem.push([-1.6 - 2.4 * Math.sin(t * 2.6) + 2.6 * t, 0.2 - t * 41]) } const l: P[] = [], r: P[] = []; stem.forEach(([x, y], i) => { const w = 1 + (i / 24) * 0.7; l.push([x - w, y]); r.push([x + w, y]) }); parts.push([...l, ...r.reverse()]); high.push(1.7)
  return { parts, high, lines: [...parts.map((p) => ({ vein: false, pts: even(p, 1, true) })), ...lines] }
}
export const draw = (m: Motif): Drawing => (m === 'flower' ? flower() : twig())
/** How far a place is from the edge of a closed line, less than nothing inside it. */
export function away(p: readonly P[], x: number, y: number): number {
  let d = 1e9, inside = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [ax, ay] = p[j], [bx, by] = p[i], ux = bx - ax, uy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy || 1))), k = (x - ax - ux * t) ** 2 + (y - ay - uy * t) ** 2; if (k < d) d = k; if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside }
  return inside ? -Math.sqrt(d) : Math.sqrt(d)
}
