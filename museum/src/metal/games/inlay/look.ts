/** How the lid looks at each stage: grey cast alloy, darkened for the drawing, cut, let in with silver, filed white, under wet earth, black. One surface; its height and its silver come from rules.ts dot by dot. */
import * as THREE from 'three'
import type { World } from '../strike/shade'
import { chart, dot, H, LINES, NX, NY, W, type Cut, type Net } from './rules'
import { LX, LY, ROUND, VINE } from './vine'

const MM = 0.001, half = THREE.DataUtils.toHalfFloat
/** How high the lid swells in its middle, in millimetres. */
export const SWELL = (x: number, y: number) => 1.7 * (1 - (x / 52) ** 2) * (1 - (y / 36) ** 2)
/** The outline of the lid, `d` millimetres inside its edge: always the same number of points on each side and in each corner, so that the rings fit together. */
const LONGS = 40, SHORTS = 28, BEND = 26, N = 2 * (LONGS + SHORTS) + 4 * BEND
function edge(d: number): [number, number][] {
  const a = LX / 2 - d, b = LY / 2 - d, r = Math.max(0, ROUND - d), l: [number, number][] = [], run = (x0: number, y0: number, x1: number, y1: number, n: number) => { for (let i = 0; i < n; i++) l.push([x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n]) }, bend = (x: number, y: number, t: number) => { for (let i = 0; i < BEND; i++) { const q = t + (i / BEND) * (Math.PI / 2); l.push([x + Math.cos(q) * r, y + Math.sin(q) * r]) } }
  run(a, -b + r, a, b - r, SHORTS); bend(a - r, b - r, 0); run(a - r, b, -a + r, b, LONGS); bend(-a + r, b - r, Math.PI / 2); run(-a, b - r, -a, -b + r, SHORTS); bend(-a + r, -b + r, Math.PI); run(-a + r, -b, a - r, -b, LONGS); bend(a - r, -b + r, Math.PI * 1.5); return l
}
/** Rings from the middle outwards and down the side. */
function rings(list: { d: number; y: number }[], swell: boolean): THREE.BufferGeometry {
  const p: number[] = [], uv: number[] = [], ix: number[] = []; for (const q of list) { const l = edge(q.d), far = [0]; for (let i = 1; i <= N; i++) far.push(far[i - 1] + Math.hypot(l[i % N][0] - l[i - 1][0], l[i % N][1] - l[i - 1][1])); for (let i = 0; i <= N; i++) { const [x, y] = l[i % N]; p.push(x * MM, (q.y + (swell && q.d > 1.2 ? SWELL(x, y) : 0)) * MM, -y * MM); uv.push(far[i] / Math.max(1e-6, far[N]), q.y) } }
  for (let j = 0; j < list.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1; ix.push(a, c, b, b, c, d) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); const n = g.attributes.normal
  list.forEach((q, j) => { const o = j * (N + 1); if (q.d > 1.2) for (let i = 0; i <= N; i++) { const x = p[(o + i) * 3] / MM, y = -p[(o + i) * 3 + 2] / MM, sx = swell ? (1.7 * 2 * x) / 52 ** 2 * (1 - (y / 36) ** 2) : 0, sy = swell ? (1.7 * 2 * y) / 36 ** 2 * (1 - (x / 52) ** 2) : 0, k = Math.hypot(sx, sy, 1); n.setXYZ(o + i, sx / k, 1 / k, -sy / k) } else { const x = n.getX(o) + n.getX(o + N), y = n.getY(o) + n.getY(o + N), z = n.getZ(o) + n.getZ(o + N), k = Math.hypot(x, y, z) || 1; for (const i of [o, o + N]) n.setXYZ(i, x / k, y / k, z / k) } }); return g
}
/** The lid: its face, a rounded edge, a side 7 mm high. The bottom is at 0, the edge of the face at 7. */
export const TALL = 7
export const lid = () => rings([...Array.from({ length: 22 }, (_, j) => ({ d: 36 - (j / 21) * 34.7, y: TALL })), { d: 0.8, y: TALL - 0.08 }, { d: 0.42, y: TALL - 0.3 }, { d: 0.14, y: TALL - 0.7 }, { d: 0, y: TALL - 1.3 }, { d: 0, y: 0.5 }, { d: 0.3, y: 0.1 }, { d: 0.8, y: 0 }], true)
/** The box that belongs to it, open side hidden under the lid: it stands on 0. */
export const box = () => rings([{ d: 36, y: 2 }, { d: 20, y: 2 }, { d: 3.6, y: 2 }, { d: 3, y: 2.6 }, { d: 3, y: 26.8 }, { d: 2.8, y: 27 }, { d: 0.9, y: 27 }, { d: 0.5, y: 26.7 }, { d: 0.5, y: 1.4 }, { d: 0.9, y: 0.4 }, { d: 1.6, y: 0 }], false)

const GRAIN = 'uniform sampler2D uGrain; vec4 seen(vec3 p, vec3 w) { return texture2D(uGrain, p.zy) * w.x + texture2D(uGrain, p.xz) * w.y + texture2D(uGrain, p.xy) * w.z; }'
export type Plain = 'cloth' | 'side' | 'silver' | 'steel' | 'wall' | 'earth' | 'rag' | 'teeth'
export function look(world: World) {
  const map = chart(), px = new Uint16Array(W * H * 4), tex = new THREE.DataTexture(px, W, H, THREE.RGBAFormat, THREE.HalfFloatType); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false
  const nd = new Uint8Array(NX * NY * 4), nets = new THREE.DataTexture(nd, NX, NY); nets.minFilter = nets.magFilter = THREE.LinearFilter; nets.needsUpdate = true
  const u = { uMap: { value: tex }, uNet: { value: nets }, uGrain: world.u.uGrain, uOil: { value: 0 }, uWash: { value: 0 }, uAll: { value: 0 } }
  // the drawing: a hair line in the middle of the stem, and round the leaves
  const places = map.from[map.from.length - 1], lineOf = new Int16Array(places); LINES.forEach((_, i) => lineOf.fill(i, map.from[i], map.from[i + 1])); for (let o = 0; o < W * H; o++) { const id = map.own[o], l = id < 0 ? null : LINES[lineOf[id]], ours = !!l && lineOf[id] < VINE.length, d = map.off[o] * (l ? l.w[id - map.from[lineOf[id]]] : 1); px[o * 4 + 2] = half(ours ? (l!.sheet ? Math.max(0, 1 - Math.abs(map.off[o] - 0.93) * (l!.w[id - map.from[lineOf[id]]]) / 0.13) : Math.max(0, 1 - d / 0.15)) : 0); px[o * 4 + 3] = half(l ? (lineOf[id] * 0.381966) % 1 : 0) /* how this piece leans: no two were tapped in alike */ }
  const done: Cut = { depth: new Float32Array(1).fill(0.5), silver: new Uint8Array(1).fill(1), seat: new Float32Array(1).fill(1), filed: new Uint8Array(1).fill(1) }; for (let i = VINE.length; i < LINES.length; i++) for (let id = map.from[i]; id < map.from[i + 1]; id++) for (let n = map.first[id]; n < map.first[id + 1]; n++) { const o = map.dots[n], [z, m] = dot(LINES[i], done, 0, map.off[o]); px[o * 4] = half(z); px[o * 4 + 1] = half(m) }
  let whole = true; tex.onUpdate = () => { whole = false }; tex.needsUpdate = true
  /** Draws some places of a line anew. */
  const redraw = (c: Cut[], l: number, a = 0, b = VINE[l].n - 1) => {
    let j0 = H, j1 = -1, i0 = W, i1 = -1; const q = c[l], line = VINE[l]; for (let k = Math.max(0, a); k <= Math.min(line.n - 1, b); k++) { const id = map.from[l] + k; for (let n = map.first[id]; n < map.first[id + 1]; n++) { const o = map.dots[n], [z, m] = dot(line, q, k, map.off[o]); px[o * 4] = half(z); px[o * 4 + 1] = half(m); const j = (o / W) | 0, i = o - j * W; if (j < j0) j0 = j; if (j > j1) j1 = j; if (i < i0) i0 = i; if (i > i1) i1 = i } }
    if (j1 >= j0) { if (!whole) for (let j = j0; j <= j1; j++) tex.addUpdateRange((j * W + i0) * 4, (i1 - i0 + 1) * 4); tex.needsUpdate = true }
  }
  /** Everything anew. */
  const all = (c: Cut[]) => { whole = true; tex.clearUpdateRanges(); VINE.forEach((_, l) => redraw(c, l)) }
  const feed = (a: Net, b: Net, c: Net, d: Net) => { for (let i = 0; i < a.length; i++) { nd[i * 4] = a[i] * 255; nd[i * 4 + 1] = b[i] * 255; nd[i * 4 + 2] = c[i] * 255; nd[i * 4 + 3] = d[i] * 255 } nets.needsUpdate = true }
  const face = new THREE.MeshStandardMaterial(), made: THREE.Material[] = [face]
  face.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO, vF; varying mat3 vM;').replace('#include <project_vertex>', '#include <project_vertex>\n vO = position; vF = normal; vM = mat3(modelViewMatrix);')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vO, vF; varying mat3 vM; uniform sampler2D uMap, uNet; uniform float uOil, uWash, uAll; ${GRAIN}`)
      .replace('#include <map_fragment>', `vec3 n0 = normalize(vF), n; vec3 wt = pow(abs(n0), vec3(4.)); wt /= wt.x + wt.y + wt.z; vec2 at = vec2(vO.x, -vO.z) * 1000., t = at / vec2(${LX}., ${LY}.) + .5; float up = smoothstep(.55, .9, n0.y);
        vec2 e = max(fwidth(t) * .8, vec2(1. / ${W}., 1. / ${H}.)), e2 = vec2(.55 / ${LX}., .55 / ${LY}.); vec4 c = texture2D(uMap, t); vec2 xa = texture2D(uMap, t + vec2(e.x, 0.)).rg, xb = texture2D(uMap, t - vec2(e.x, 0.)).rg, ya = texture2D(uMap, t + vec2(0., e.y)).rg, yb = texture2D(uMap, t - vec2(0., e.y)).rg;
        float z = c.r * up, m = clamp(c.g, 0., 1.) * up, cav = clamp(((texture2D(uMap, t + vec2(e2.x, 0.)).r + texture2D(uMap, t - vec2(e2.x, 0.)).r + texture2D(uMap, t + vec2(0., e2.y)).r + texture2D(uMap, t - vec2(0., e2.y)).r) * .25 - c.r) * 2.2, -1., 1.) * up;
        vec2 slope = vec2((xa.r - xb.r) / (2. * e.x * ${LX}.), (ya.r - yb.r) / (2. * e.y * ${LY}.)) * up;
        vec4 q = texture2D(uNet, t), g1 = seen(vO * 11., wt), g2 = seen(vO * 47., wt); float r1 = (g1.r - .5) * .5;
        float filed = max(uAll, smoothstep(.3, .6, q.g + r1 * .6 * (1. - q.g))), dark = (1. - uOil) * (1. - uAll) * smoothstep(.25, .6, q.r + r1 * .7 * (1. - q.r)) * (1. - filed), oil = max(uAll, uOil * smoothstep(.1, .9, q.r)), wet = smoothstep(.2, .5, q.b * (1. - uWash) + r1 * .5 * q.b * (1. - uWash)), black = max(uAll, smoothstep(.05, .95, q.a + r1 * .5 * (1. - q.a) * step(.01, q.a)));
        /* the marks of the tools: the file runs across, the hammer leaves dents */
        float fine = texture2D(uGrain, vec2(at.x * .012 + at.y * .003, at.y * .55 - at.x * .02)).r * .6 + texture2D(uGrain, vec2(at.x * .02 - at.y * .012, at.y * .9 + at.x * .05)).r * .4;
        vec3 alloy = mix(vec3(.34, .345, .355), vec3(.52, .525, .53), g1.a * .5 + .5 * fine); alloy = mix(alloy * .5, alloy, filed); float rough = mix(.62, .38, filed) + .22 * (fine - .5), metal = .95;
        float cutin = smoothstep(.02, .09, -z) * (1. - m); vec3 col = mix(alloy, vec3(.036, .037, .044) * (.7 + .7 * g1.a), dark * (1. - cutin)); metal = mix(metal, .35, dark * (1. - cutin)); rough = mix(rough, .5, dark * (1. - cutin));
        float drawn = clamp(c.b, 0., 1.) * up * (1. - m) * dark * (1. - cutin); col = mix(col, vec3(.6, .6, .58), drawn * .8);
        col = mix(col, alloy * (1.05 - .45 * smoothstep(.1, .6, -z)), cutin); rough = mix(rough, .33 + .3 * g2.r, cutin);
        /* the black */ vec3 night = mix(vec3(.0105, .0102, .0112), vec3(.02, .0195, .02), g1.a); float pale = 1. - smoothstep(.1, .75, black); col = mix(col, mix(night, vec3(.10, .10, .10), pale), step(.001, black) * smoothstep(0., .35, black)); metal = mix(metal, .0, smoothstep(0., .5, black)); rough = mix(rough, mix(.74, .36, oil) + .12 * (fine - .5) + .1 * (g2.r - .5), smoothstep(0., .5, black)); col *= mix(1., .72, oil * black);
        /* the silver: metal and nothing else, so that it shows the room and not a colour of its own. Every piece leans a little its own way, wire is a hair round, and the file has left its lines */
        float nap = texture2D(uGrain, vec2(at.x * .0021 + at.y * .0004, at.y * .062 - at.x * .011)).r * .55 + texture2D(uGrain, vec2(at.x * .0043 - at.y * .001, at.y * .137 - at.x * .024 + .37)).r * .45, seen1 = 1. - smoothstep(.12, .34, max(fwidth(at.x), fwidth(at.y)));
        vec3 sil = mix(vec3(.80, .785, .75), vec3(.95, .93, .885), clamp(.35 + .5 * g1.r + (nap - .5) * 1.1 * filed * seen1, 0., 1.)); sil *= mix(.74, 1., oil); col = mix(col, sil, m); metal = mix(metal, 1., m); rough = mix(rough, mix(mix(.34, .29, filed), .2, oil) + .3 * (nap - .5) * filed + .06 * (g2.r - .5), m);
        col *= 1. - .55 * clamp(cav, 0., 1.);
        float grit = mix(.1, .05, filed); vec2 file2 = vec2(texture2D(uGrain, vec2(at.x * .012, at.y * .7)).g - .5, texture2D(uGrain, vec2(at.x * .012, at.y * .7)).b - .5) * vec2(.02, .16) * filed; slope += file2 * mix(1., .45, oil); slope += (g2.gb - .5) * grit * (1. + black * (1. - m)); slope += (g1.gb - .5) * vec2(.12, .12) * m * (1. - filed);
        /* the gleam: lean, swell and file lines of the silver; and its edge, which stands a hair above the black once the ground has been eaten */
        vec2 rim = vec2(xa.g - xb.g, ya.g - yb.g) / vec2(2. * e.x * ${LX}., 2. * e.y * ${LY}.) * up; float turnd = c.a * 6.2832; slope += (vec2(cos(turnd), sin(turnd)) * .075 + (seen(vO * 23., wt).ga - .5) * vec2(.16, .1) + (texture2D(uGrain, vec2(at.x * .0021 + at.y * .0004, at.y * .062 - at.x * .011)).gb - .5) * vec2(.03, .2) * seen1) * m * filed; slope += clamp(rim * .085, -.55, .55) * mix(.25, 1., black);
        /* wet earth over it */ if (wet > .001) { vec4 g3 = seen(vO * 23., wt); vec3 mud = mix(vec3(.10, .068, .044), vec3(.19, .135, .09), g1.r * .6 + g3.a * .4); col = mix(col, mud, wet); metal *= 1. - wet; rough = mix(rough, .42 + .35 * g3.r, wet); slope = mix(slope, (g1.gb - .5) * .55 + (g3.gb - .5) * .5, wet); }
        /* clear water that runs over it */ float run = uWash * (1. - uWash) * 4.; rough = mix(rough, .07, run * .7); slope += (texture2D(uGrain, at * .013 + vec2(0., uWash * 1.3)).gb - .5) * run * .6;
        n = normalize(n0 - vec3(slope.x, 0., -slope.y)); diffuseColor.rgb = col;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(rough, .06, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = clamp(metal, 0., 1.);').replace('#include <normal_fragment_maps>', 'normal = normalize(vM * n) * faceDirection;')
  }
  face.customProgramCacheKey = () => 'inlay-face'
  const PLAIN: Record<Plain, string> = {
    cloth: 'vec2 q = p.xz * 1000. / .92; vec2 f = fract(q) - .5; float chk = mod(floor(q.x) + floor(q.y), 2.), fade = 1. - smoothstep(.25, .7, max(fwidth(q.x), fwidth(q.y))); vec4 a = seen(p * 5., w), b = seen(p * 19., w); col = mix(vec3(.40, .355, .285), vec3(.56, .51, .43), a.a * .6 + b.r * .4); col *= 1. - fade * .35 * smoothstep(.2, .5, max(abs(f.x), abs(f.y))); float band = 1. - smoothstep(.0035, .0045, abs(abs(p.z) - .118)); col = mix(col, vec3(.16, .035, .028), band * .85); rough = .95; k = (chk > .5 ? vec2(f.x * 1.1, 0.) : vec2(0., f.y * 1.1)) * fade + (a.gb - .5) * .8; amp = .5;',
    side: `vec4 a = seen(p * 11., w), b = seen(p * 47., w); col = mix(vec3(.0085, .0082, .009), vec3(.017, .0165, .017), a.a); rough = .38 + .12 * (b.r - .5); float y = vO.y * 1000., ln = 1. - smoothstep(.2, .3, min(abs(y - 4.), abs(y - 21.5))); vec2 c = vec2(fract(vU.x * 37.) * 9. - 4.5, y - 12.75), d = vec2(c.x * .82 + c.y * .57, -c.x * .57 + c.y * .82); float lf = 1. - smoothstep(.9, 1.06, abs(d.y) / max(.05, 1.75 * (1. - pow(abs(d.x) / 5.4, 2.)))); lf *= step(abs(d.x), 5.4); float vein = 1. - smoothstep(.12, .2, abs(d.y)); lf *= 1. - vein * step(abs(d.x), 4.); float mm = max(ln, lf) * step(2., y) * step(n0.y, .5); col = mix(col, vec3(.93, .915, .88), mm); float no = floor(vU.x * 37.) + step(6., y), nap = texture2D(uGrain, vec2(vU.x * 23., y * .08)).r; col *= mix(1., .82 + .36 * nap, mm); metal = mm; rough = mix(rough, .16 + .22 * nap, mm); k = b.gb - .5 + (vec2(fract(no * .618), fract(no * .381966 + .3)) - .5) * 2.2 * mm; amp = .05;`,
    silver: 'vec4 b = seen(p * 60., w); col = vec3(.94, .925, .89); metal = 1.; rough = .24 + .16 * b.r; k = b.gb - .5; amp = .05;',
    steel: 'vec4 a = seen(p * 9., w), b = seen(p * 41., w); col = mix(vec3(.2, .195, .19), vec3(.42, .41, .4), a.r); metal = .95; rough = .34 + .2 * b.r; k = b.gb - .5; amp = .08;',
    teeth: 'vec2 q = vec2(p.x + p.z * .9, p.x - p.z * 1.4) * 1000. / 1.15, f = fract(q) - .5; float fade = 1. - smoothstep(.3, .8, max(fwidth(q.x), fwidth(q.y))), up = step(.6, abs(n0.y)); vec4 a = seen(p * 9., w), b = seen(p * 41., w); float cut = max(smoothstep(.22, .48, abs(f.x)), smoothstep(.22, .48, abs(f.y))) * fade * up; col = mix(vec3(.15, .15, .152), vec3(.31, .31, .305), a.r) * (1. - .75 * cut); metal = .92; rough = .36 + .2 * b.r + .2 * cut; k = vec2(f.x + f.y, f.y - f.x) * fade * up * .9 + (b.gb - .5) * .3; amp = .4;',
    wall: 'vec4 a = seen(p * 1.4, w), b = seen(p * 9., w); col = mix(vec3(.12, .13, .14), vec3(.21, .22, .225), a.a * .6 + b.r * .4); rough = .96; k = a.gb * .5 + b.gb * .8 - .65; amp = .6;',
    earth: 'vec4 a = seen(p * 14., w), b = seen(p * 49., w); col = mix(vec3(.10, .068, .044), vec3(.2, .14, .092), a.r); rough = .6 + .3 * b.r; k = a.gb + b.gb - 1.; amp = .45;',
    rag: 'vec4 a = seen(p * 14., w), b = seen(p * 120., w); col = mix(vec3(.33, .3, .25), vec3(.5, .46, .39), a.a) * (.85 + .3 * b.r); vec2 q = (w.y > max(w.x, w.z) ? p.xz : w.x > w.z ? p.zy : p.xy) * 1000. + (a.gb - .5) * .9, f = fract(q / .62) - .5; float fade = 1. - smoothstep(.25, .8, max(fwidth(q.x), fwidth(q.y)) / .62), line = 1. - smoothstep(.3, .5, min(abs(mod(q.x, 17.) - 5.), abs(mod(q.x, 17.) - 6.6))); col = mix(col, vec3(.045, .06, .12), line * .7); col *= 1. - .3 * fade * smoothstep(.2, .5, max(abs(f.x), abs(f.y))); rough = .96; k = a.gb + b.gb * .8 - .9 + f * fade * .5; amp = .5;',
  }
  const plain = (kind: Plain) => {
    const m = new THREE.MeshStandardMaterial(); made.push(m)
    m.onBeforeCompile = (s) => {
      s.uniforms.uGrain = world.u.uGrain; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO, vF; varying vec2 vU; varying mat3 vM;').replace('#include <project_vertex>', '#include <project_vertex>\n vO = position; vF = normal; vU = uv; vM = mat3(modelViewMatrix);')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vO, vF; varying vec2 vU; varying mat3 vM; ${GRAIN}`).replace('#include <map_fragment>', `vec3 col, p = vO, n0 = normalize(vF), w = pow(abs(n0), vec3(4.)); w /= w.x + w.y + w.z; float rough = .9, metal = 0., amp = 0.; vec2 k = vec2(0.); ${PLAIN[kind]} diffuseColor.rgb = col;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metal;').replace('#include <normal_fragment_maps>', '{ vec3 t1 = normalize(abs(n0.y) > .8 ? vec3(1., 0., 0.) : cross(vec3(0., 1., 0.), n0)), t2 = cross(n0, t1); normal = normalize(vM * normalize(n0 + (t1 * k.x + t2 * k.y) * amp * 2.)) * faceDirection; }')
    }
    m.customProgramCacheKey = () => `inlay-${kind}`; return m
  }
  return { u, face, plain, redraw, all, feed, dispose: () => { tex.dispose(); nets.dispose(); made.forEach((m) => m.dispose()) } }
}
