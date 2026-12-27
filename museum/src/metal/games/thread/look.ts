/** How the bowl looks at each stage: one skin over the clay core that is wax, then wet clay, then brass, and always as thick as the thread was laid. And the mould round it, which breaks. */
import * as THREE from 'three'
import type { World } from '../strike/shade'
import { CH, CW, H, LONG, spot, W, type Net } from './rules'

const MM = 0.001, TAU = Math.PI * 2, half = THREE.DataUtils.toHalfFloat
/** The skin as a net of points: `u` round, `s` up; the first row stays on the core, so that the rim has an edge. */
export function skin(rows: number, cols: number, rim = true): THREE.BufferGeometry {
  const p: number[] = [], n: number[] = [], t: number[] = [], e: number[] = [], m: number[] = [], ix: number[] = [], line = Array.from({ length: rows + 1 }, (_, j) => (j / rows) * LONG); if (rim) line.unshift(0)
  line.forEach((s, j) => { const q = spot(s); for (let i = 0; i <= cols; i++) { const a = (i / cols) * TAU, c = Math.cos(a), z = Math.sin(a); p.push(q.r * c * MM, q.y * MM, q.r * z * MM); n.push(q.nr * c, q.ny, q.nr * z); t.push(i / cols, s / LONG); e.push(rim && !j ? 0 : 1); m.push(q.r, q.nr, q.ny) } })
  for (let j = 0; j < line.length - 1; j++) for (let i = 0; i < cols; i++) { const a = j * (cols + 1) + i, b = a + 1, c = a + cols + 1, d = c + 1; ix.push(a, c, b, b, c, d) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.setAttribute('aEdge', new THREE.Float32BufferAttribute(e, 1)); g.setAttribute('aSpot', new THREE.Float32BufferAttribute(m, 3)); g.setIndex(ix); return g
}

const HEAD = /* glsl */ `
uniform sampler2D uH, uNet, uGrain; uniform float uMode, uBaked, uGrow, uHeat; uniform vec3 uBed, uCoals; varying vec2 vT; varying float vEdge; varying vec3 vSpot, vO, vW; varying mat3 vM;
float tall(vec2 t) { return texture2D(uH, vec2(t.x + .5 / ${W}., (t.y * ${H - 1}. + .5) / ${H}.)).r; }
vec4 nets(vec2 t) { return texture2D(uNet, vec2(t.x, (t.y * ${CH - 1}. + .5) / ${CH}.)); }
vec4 seen(float k) { vec3 w = vec3(abs(cos(vT.x * ${TAU}) * vSpot.y), abs(vSpot.z), abs(sin(vT.x * ${TAU}) * vSpot.y)); w = pow(w + .001, vec3(3.)); w /= w.x + w.y + w.z; vec3 p = vO * k; return texture2D(uGrain, p.zy) * w.x + texture2D(uGrain, p.xz) * w.y + texture2D(uGrain, p.xy) * w.z; }
/* the clay round it: how thick, in millimetres, at a place */
float shell(vec2 t) { float c = nets(t).b, a = texture2D(uGrain, t * vec2(3., 1.) + .13).r, b = texture2D(uGrain, t * vec2(9., 3.)).r; c = smoothstep(.12, .9, c + ((a - .5) * .9 + (b - .5) * .5) * c * (1. - c) * 4.); return c * (7.5 + 6. * (a - .5) + 1.6 * (b - .5)); }
`
export interface Look { u: { uH: { value: THREE.DataTexture }; uNet: { value: THREE.DataTexture }; uMode: { value: number }; uBaked: { value: number }; uGrow: { value: number }; uHeat: { value: number } }; bowl: THREE.MeshStandardMaterial; inner: THREE.MeshStandardMaterial; core: THREE.MeshStandardMaterial; mould: THREE.MeshStandardMaterial; earth: (kind: Earth) => THREE.MeshStandardMaterial; wax: (h: Float32Array, lo?: number, hi?: number) => void; nets: (coat: Net, shine: Net, clay: Net) => void; dispose: () => void }
export type Earth = 'floor' | 'wall' | 'pot' | 'wax' | 'rice' | 'slip' | 'leaf' | 'rag'
export function look(world: World): Look {
  const hd = new Uint16Array(W * H), hT = new THREE.DataTexture(hd, W, H, THREE.RedFormat, THREE.HalfFloatType); hT.wrapS = THREE.RepeatWrapping; hT.minFilter = hT.magFilter = THREE.LinearFilter; hT.needsUpdate = true
  const nd = new Uint8Array(CW * CH * 4), nT = new THREE.DataTexture(nd, CW, CH); nT.wrapS = THREE.RepeatWrapping; nT.minFilter = nT.magFilter = THREE.LinearFilter; nT.needsUpdate = true
  const u = { uH: { value: hT }, uNet: { value: nT }, uMode: { value: 0 }, uBaked: { value: 0 }, uGrow: { value: 1 }, uHeat: { value: 0 }, uGrain: world.u.uGrain, uBed: world.u.uBed, uCoals: world.u.uCoals }
  /** `lift`: how far the point stands off the core; `body` fills col, rough, metal, n (in the bowl's own measures) and emit. */
  const make = (key: string, lift: string, body: string, side: THREE.Side = THREE.FrontSide) => {
    const m = new THREE.MeshStandardMaterial({ side })
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u)
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute float aEdge; attribute vec3 aSpot;\n${HEAD}`).replace('#include <begin_vertex>', `vT = uv; vEdge = aEdge; vSpot = aSpot; vec3 transformed = position + normal * (${lift}) * aEdge * .001; vO = transformed; vM = mat3(modelViewMatrix); vW = (modelMatrix * vec4(transformed, 1.)).xyz;`)
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD}`)
        .replace('#include <map_fragment>', `vec3 col, emit = vec3(0.), n; float rough = .5, metal = 0.; { float an = vT.x * ${TAU}; vec3 e = vec3(cos(an), 0., sin(an)), N = normalize(e * vSpot.y + vec3(0., vSpot.z, 0.)), U = vec3(-e.z, 0., e.x), S = normalize(e * -vSpot.z + vec3(0., vSpot.y, 0.)); float mu = max(vSpot.x, .8) * ${TAU}, ms = ${LONG.toFixed(3)}; vec2 fw = max(fwidth(vT), vec2(1e-5)); ${body} } diffuseColor.rgb = col;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(rough, .05, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metal;')
        .replace('#include <normal_fragment_maps>', 'normal = normalize(vM * n) * faceDirection;')
        .replace('#include <emissivemap_fragment>', `{ vec3 G = inverseTransformDirection(normal, viewMatrix), l = uBed - vW; float d2 = dot(l, l); totalEmissiveRadiance = emit + col * uCoals * max(dot(G, normalize(l)) * .85 + .15, 0.) * .045 / (d2 + .05); }`)
    }
    m.customProgramCacheKey = () => `thread-${key}`; return m
  }
  // the furrows between the threads, at the size of a dot on the screen
  const RELIEF = `vec2 e1 = max(fw * .8, vec2(1. / ${W}., 1. / ${H}.)); float h = tall(vT), hx = (tall(vT + vec2(e1.x, 0.)) - tall(vT - vec2(e1.x, 0.))) / (2. * e1.x * mu), hy = (tall(vT + vec2(0., e1.y)) - tall(vT - vec2(0., e1.y))) / (2. * e1.y * ms); vec2 e2 = vec2(1.5 / mu, 1.5 / ms); float cav = clamp(((tall(vT + vec2(e2.x, 0.)) + tall(vT - vec2(e2.x, 0.)) + tall(vT + vec2(0., e2.y)) + tall(vT - vec2(0., e2.y))) * .25 - h) / 1.3, -1., 1.);
    vec4 g1 = seen(9.), g2 = seen(41.), k = nets(vT); float bump = 0.;`
  const CLOSE = `n = N - (U * hx + S * hy) * bump; vec2 t2 = g2.gb - .5, t1 = g1.gb - .5; n += (U * t2.x + S * t2.y) * grit + (U * t1.x + S * t1.y) * grit * .8; n = normalize(mix(-S * .9 + N * .3, n, smoothstep(.55, 1., vEdge)));`
  const bowl = make('bowl', 'tall(uv) * (uMode > .5 && uMode < 1.5 ? 1. - .12 * nets(uv).r : 1.) + (uMode > .5 && uMode < 1.5 ? .45 * nets(uv).r : 0.)', `${RELIEF} float grit = .1, on = smoothstep(.12, .4, h);
    if (uMode < 1.5) {
      /* the core, brown clay with husk in it */ vec3 clay = mix(vec3(.235, .15, .092), vec3(.34, .23, .145), g1.r); float husk = smoothstep(.71, .77, texture2D(uGrain, vT * vec2(23., 5.) + g1.a * .1).r); clay = mix(clay, vec3(.5, .39, .22), husk * .7);
      /* bees' wax boiled with resin */ vec3 wax = mix(vec3(.16, .062, .018), vec3(.27, .115, .034), clamp(g1.a * .7 + .5 * -cav + .15, 0., 1.)); wax *= 1. - .5 * clamp(cav, 0., 1.);
      col = mix(clay * (1. - .35 * smoothstep(.0, .5, cav)), wax, on); rough = mix(.93, .36 + .16 * (g2.r - .5) + .1 * g1.r, on); bump = 1.; grit = mix(.42, .055, on); emit = wax * on * .035;
      if (uMode > .5) { float c = smoothstep(.2, .55, k.r + (g1.r - .5) * .35 * (1. - k.r)); vec3 slip = mix(vec3(.105, .075, .052), vec3(.155, .115, .08), g1.a); col = mix(col, slip * (1. - .25 * clamp(cav, 0., 1.)), c); rough = mix(rough, .4 + .25 * g1.r, c); bump = mix(1., .5, c); grit = mix(grit, .13, c); emit *= 1. - c; }
    } else {
      if (h < .2 && vEdge > .5) discard; float coarse = 1. - smoothstep(.25, .6, k.r), dirt = clamp(cav, 0., 1.);
      float p = smoothstep(.12, .8, k.g * 1.5 - dirt * 1.25 - coarse * .35 + (g1.r - .5) * .22 - .12);
      vec3 skin0 = mix(vec3(.105, .066, .034), vec3(.27, .165, .072), g1.a * .75 + g2.r * .25); skin0 = mix(skin0, vec3(.055, .042, .033), smoothstep(.1, .75, dirt + (g1.r - .5) * .5)); skin0 = mix(skin0, vec3(.2, .15, .1), coarse * .4 * g2.r);
      vec3 brass = mix(vec3(.80, .545, .20), vec3(.93, .69, .31), g1.r); col = mix(skin0, brass * (1. - .5 * dirt), p); metal = mix(.72, 1., p); rough = mix(.56 + .2 * (g2.r - .5), .2 + .13 * g2.r + .06 * g1.a, p) + coarse * .15; bump = 1.; grit = mix(.2, .045, p) + coarse * .85; emit = vec3(.9, .18, .02) * uHeat * (1. - dirt * .4);
    } ${CLOSE}`)
  const inner = make('inner', '0.', `${RELIEF} float grit = .1; if (h < .2) discard; float p = .35 + .4 * g1.r; vec3 skin0 = mix(vec3(.12, .075, .038), vec3(.3, .19, .085), g1.a); col = mix(skin0, vec3(.82, .58, .24), p * .75); metal = .9; rough = .42 - .1 * p + .1 * (g2.r - .5); bump = .06; ${CLOSE.replace('mix(-S * .9 + N * .3, n, smoothstep(.55, 1., vEdge))', 'n')} n = -n;`, THREE.BackSide)
  const core = make('core', '-.15', `${RELIEF} float grit = .5; col = mix(vec3(.026, .022, .019), vec3(.075, .052, .038), g1.r); rough = .95; ${CLOSE}`)
  const mould = make('mould', 'max(tall(uv) * .92, 0.) + shell(uv) * uGrow', `vec4 g1 = seen(6.), g2 = seen(29.); vec2 e1 = max(fw, vec2(1. / 400., 1. / 130.)); float c = shell(vT) * uGrow, hx = (shell(vT + vec2(e1.x, 0.)) - shell(vT - vec2(e1.x, 0.))) * uGrow / (2. * e1.x * mu), hy = (shell(vT + vec2(0., e1.y)) - shell(vT - vec2(0., e1.y))) * uGrow / (2. * e1.y * ms); if (c < .35 && uGrow > .98) discard;
    float f = clamp(c / 6., 0., 1.), out1 = smoothstep(.62, .85, f + (g1.r - .5) * .3), husk = smoothstep(.66, .74, texture2D(uGrain, vT * vec2(31., 7.) + g1.a * .2).r); vec3 raw = mix(vec3(.15, .098, .062), vec3(.235, .16, .105), g1.r), fired = mix(vec3(.25, .125, .07), vec3(.42, .24, .145), g1.r), black = mix(vec3(.022, .019, .017), vec3(.055, .042, .034), g2.r); raw = mix(raw, vec3(.4, .31, .18), husk * .55); fired = mix(fired, black, max(husk * .8, smoothstep(.52, .8, g1.a) * .75));
    col = mix(raw, mix(black, fired, out1), uBaked); rough = .94; n = normalize(N - U * hx - S * hy + (U * (g2.g - .5) + S * (g2.b - .5)) * .8 + (U * (g1.g - .5) + S * (g1.b - .5)) * .6);`)
  const made: THREE.Material[] = [bowl, inner, core, mould]
  const EARTH: Record<Earth, string> = {
    floor: 'vec4 c = seen(47., w), f = seen(6.3, w); vec2 q = vO.xz; float m = a.a * .35 + f.r * .35 + c.r * .3, st = 0.; for (int i = 0; i < 3; i++) { float t = 1.1 + float(i) * 1.9, o = float(i) * .37; vec2 r = mat2(cos(t), -sin(t), sin(t), cos(t)) * q; st = max(st, smoothstep(.8, .86, texture2D(uGrain, r * vec2(5.5, 62.) + o).a) * smoothstep(.45, .7, texture2D(uGrain, r * 3.1 + o).r)); } col = mix(vec3(.082, .056, .038), vec3(.165, .118, .08), m); col = mix(col, vec3(.3, .235, .135), st * .55); rough = .96; k = f.gb * .5 + c.gb * .6 + b.gb * .5 - .8; amp = .5;',
    wall: 'float m = a.a * .55 + b.r * .45; col = mix(vec3(.24, .15, .092), vec3(.36, .245, .155), m); col *= .75 + .5 * a.r; rough = .97; k = a.gb * .9 + b.gb * .8 - .85; amp = .7;',
    pot: 'float m = b.r, soot = smoothstep(.45, .75, a.a); col = mix(vec3(.24, .13, .08), vec3(.38, .22, .135), m); col = mix(col, vec3(.045, .036, .03), soot * .75 * uBaked + .12); rough = .95; k = a.gb * .7 + b.gb * .9 - .8; amp = .75; emit = vec3(1., .13, .01) * uHeat * .3 * (.25 + 1.3 * a.r) * (1. - .7 * soot) * (1. - smoothstep(.09, .14, length(vW.xz - uBed.xz)));',
    wax: 'col = mix(vec3(.15, .058, .017), vec3(.27, .115, .035), a.a); rough = .38 + .15 * b.r; k = b.gb - .5; amp = .09; emit = col * .035;',
    rice: 'col = mix(vec3(.62, .52, .36), vec3(.82, .74, .57), a.r); rough = .55; k = b.gb - .5; amp = .1;',
    slip: 'col = vec3(.12, .085, .058); rough = .28; k = a.gb - .5; amp = .06;',
    rag: 'vec4 c = seen(130., w); col = mix(vec3(.2, .165, .12), vec3(.36, .31, .24), a.a * .6 + c.r * .4); vec2 q = (w.y > max(w.x, w.z) ? vO.xz : w.x > w.z ? vO.zy : vO.xy) * 1000. + (a.gb - .5) * .9, f = fract(q / .62) - .5; float fade = 1. - smoothstep(.25, .8, max(fwidth(q.x), fwidth(q.y)) / .62), line = 1. - smoothstep(.3, .5, min(abs(mod(q.x, 17.) - 5.), abs(mod(q.x, 17.) - 6.6))); col = mix(col, vec3(.15, .035, .028), line * .7); col *= 1. - .3 * fade * smoothstep(.2, .5, max(abs(f.x), abs(f.y))); rough = .97; k = a.gb + c.gb * .7 + b.gb * .5 - 1.1 + f * fade * .5; amp = .5;',
    leaf: 'float v = smoothstep(.0, .1, abs(sin(vO.x * 260. + vO.z * 60.))); col = mix(vec3(.12, .15, .035), vec3(.2, .22, .06), a.r) * (.75 + .25 * v); rough = .55; k = a.gb - .5; amp = .3;',
  }
  /** Plain things of clay, wax and grain. */
  const earth = (kind: Earth) => {
    const m = new THREE.MeshStandardMaterial({ side: kind === 'leaf' ? THREE.DoubleSide : THREE.FrontSide }); made.push(m)
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO, vW, vF; varying mat3 vM;').replace('#include <project_vertex>', '#include <project_vertex>\n vO = position; vF = normal; vec4 wp = vec4(transformed, 1.); vM = mat3(modelViewMatrix);\n#ifdef USE_INSTANCING\n wp = instanceMatrix * wp; vM = vM * mat3(instanceMatrix); vO += instanceMatrix[3].xyz;\n#endif\n vW = (modelMatrix * wp).xyz;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uGrain; uniform float uBaked, uHeat; uniform vec3 uBed, uCoals; varying vec3 vO, vW, vF; varying mat3 vM; vec4 seen(float q, vec3 w) { vec3 p = vO * q; return texture2D(uGrain, p.zy) * w.x + texture2D(uGrain, p.xz) * w.y + texture2D(uGrain, p.xy) * w.z; }')
        .replace('#include <map_fragment>', `vec3 col, emit = vec3(0.), n0 = normalize(vF), w = pow(abs(n0), vec3(4.)); w /= w.x + w.y + w.z; float rough = .9, amp = 0.; vec2 k = vec2(0.); vec4 a = seen(2.3, w), b = seen(17., w); ${kind === 'floor' || kind === 'wall' ? '' : 'a = seen(9., w); b = seen(43., w);'} ${EARTH[kind]} diffuseColor.rgb = col;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;').replace('#include <normal_fragment_maps>', '{ vec3 t = normalize(abs(n0.y) > .8 ? vec3(1., 0., 0.) : cross(vec3(0., 1., 0.), n0)), q = cross(n0, t); normal = normalize(vM * normalize(n0 + (t * k.x + q * k.y) * amp * 2.)) * faceDirection; }')
        .replace('#include <emissivemap_fragment>', '{ vec3 G = inverseTransformDirection(normal, viewMatrix), l = uBed - vW; float d2 = dot(l, l); totalEmissiveRadiance = emit + col * uCoals * max(dot(G, normalize(l)) * .85 + .15, 0.) * .06 / (d2 * (1. + d2) + .04); }')
    }
    m.customProgramCacheKey = () => `thread-earth-${kind}`; return m
  }
  return {
    u, bowl, inner, core, mould, earth,
    wax: (h, lo = 0, hi = H - 1) => { for (let i = lo * W; i < (hi + 1) * W; i++) hd[i] = half(h[i]); hT.needsUpdate = true },
    nets: (a, b, c) => { for (let i = 0; i < a.length; i++) { nd[i * 4] = a[i] * 255; nd[i * 4 + 1] = b[i] * 255; nd[i * 4 + 2] = c[i] * 255; nd[i * 4 + 3] = 255 } nT.needsUpdate = true },
    dispose: () => { hT.dispose(); nT.dispose(); made.forEach((m) => m.dispose()) },
  }
}
