/** The surfaces of the smithy: iron, worked steel, brick, wood, coal, and iron that glows. One grain, made on the spot, is read at several sizes; nothing is downloaded. */
import * as THREE from 'three'
import type { Stage } from '../kit'

/* ---- the grain: height, its two slopes, and a second slow pattern */
export function grain(n = 512): THREE.DataTexture {
  let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
  const layer = (cells: number, out: Float32Array, k: number) => {
    const g = new Float32Array(cells * cells).map(() => rnd())
    for (let y = 0; y < n; y++) { const v = (y / n) * cells, j = v | 0, fy = v - j, ty = fy * fy * (3 - 2 * fy), r0 = j * cells, r1 = ((j + 1) % cells) * cells; for (let x = 0; x < n; x++) { const u = (x / n) * cells, i = u | 0, fx = u - i, tx = fx * fx * (3 - 2 * fx), i1 = (i + 1) % cells, a = g[r0 + i] + (g[r0 + i1] - g[r0 + i]) * tx, b = g[r1 + i] + (g[r1 + i1] - g[r1 + i]) * tx; out[y * n + x] += (a + (b - a) * ty) * k } }
  }
  const h = new Float32Array(n * n), m = new Float32Array(n * n); for (const [c, k] of [[6, 0.34], [13, 0.27], [29, 0.18], [61, 0.12], [127, 0.09]]) layer(c, h, k); for (const [c, k] of [[4, 0.45], [9, 0.28], [23, 0.16], [53, 0.11]]) layer(c, m, k)
  const spread = (a: Float32Array) => { let lo = 9, hi = -9; for (const v of a) { lo = Math.min(lo, v); hi = Math.max(hi, v) } for (let i = 0; i < a.length; i++) a[i] = (a[i] - lo) / (hi - lo) }; spread(h); spread(m)
  const d = new Uint8Array(n * n * 4), at = (x: number, y: number) => h[((y + n) % n) * n + ((x + n) % n)], byte = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)))
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const o = (y * n + x) * 4; d[o] = byte(at(x, y)); d[o + 1] = byte(0.5 + (at(x + 1, y) - at(x - 1, y)) * 3); d[o + 2] = byte(0.5 + (at(x, y + 1) - at(x, y - 1)) * 3); d[o + 3] = byte(m[y * n + x]) }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t
}

/* ---- the colours of heat, as an eye sees them in a dark room: light, not paint */
const GLOW: [number, number, number, number][] = [[500, 0, 0, 0], [600, 0.045, 0.002, 0], [700, 0.24, 0.011, 0.001], [800, 0.85, 0.06, 0.004], [900, 2.1, 0.24, 0.016], [1000, 4, 0.8, 0.06], [1100, 6.6, 2, 0.2], [1200, 9.6, 4.1, 0.62], [1300, 13, 7.4, 1.9], [1400, 17, 12, 5.4], [1500, 21, 17, 10]]
export function light(t: number): [number, number, number] {
  if (t <= 500) return [0, 0, 0]; const i = Math.min(GLOW.length - 2, Math.floor((t - 500) / 100)), a = GLOW[i], b = GLOW[i + 1], k = Math.min(1, (t - a[0]) / (b[0] - a[0])); return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k]
}
function glowMap() { const n = 256, d = new Uint16Array(n * 4); for (let i = 0; i < n; i++) { const c = light(500 + (1000 * i) / (n - 1)); for (let k = 0; k < 3; k++) d[i * 4 + k] = THREE.DataUtils.toHalfFloat(c[k]); d[i * 4 + 3] = THREE.DataUtils.toHalfFloat(1) } const t = new THREE.DataTexture(d, n, 1, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t }

const COMMON = /* glsl */ `
uniform sampler2D uGrain, uGlow; uniform vec3 uA, uB, uHot, uBed, uCoals; uniform float uTime, uFire; varying vec3 vO, vW, vF, vH;
struct Skin { vec3 col, slope, emit; float rough, metal; };
/* height in w, its slope in xyz, read from three sides */
vec4 rub(vec3 p, vec3 w) { vec4 a = texture2D(uGrain, p.zy), b = texture2D(uGrain, p.xz), c = texture2D(uGrain, p.xy); vec2 i = a.gb - .5, j = b.gb - .5, k = c.gb - .5; return vec4(vec3(0., i.y, i.x) * w.x + vec3(j.x, 0., j.y) * w.y + vec3(k.x, k.y, 0.) * w.z, a.r * w.x + b.r * w.y + c.r * w.z); }
float slow(vec3 p, vec3 w) { return texture2D(uGrain, p.zy).a * w.x + texture2D(uGrain, p.xz).a * w.y + texture2D(uGrain, p.xy).a * w.z; }
vec3 glow(float t) { return texture2D(uGlow, vec2(clamp((t - 500.) / 1000., .002, .998), .5)).rgb; }
float dice(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
`
/** Each skin says what the surface is at a point p (metres, in the thing's own measures) with the side weights w. */
const SKINS = {
  // forged and black with old scale; its high places rubbed bare
  iron: `vec4 a = rub(p * 2.6, w), b = rub(p * 11., w); float m = slow(p * 1.7, w), wear = smoothstep(.55, .8, a.w * .7 + b.w * .3);
    q.col = mix(vec3(.028, .027, .029), vec3(.16, .15, .145), wear * .55); q.col = mix(q.col, vec3(.085, .044, .024), smoothstep(.56, .78, m) * .5); q.rough = mix(.66, .4, wear) + .1 * (b.w - .5); q.metal = .88 - .3 * smoothstep(.56, .78, m); q.slope = a.xyz * .5 + b.xyz * .55;`,
  // the face of the anvil: struck bright, dark towards its edges, small dents and fine scratches
  steel: `vec4 a = rub(p * 1.9, w), b = rub(p * 9., w); float m = slow(p * 3.1, w), s = texture2D(uGrain, vec2(p.x * 1.3 + p.z * .4, p.z * 26. - p.x * 3.)).r, bare = smoothstep(.22, .62, m) * (.35 + .65 * smoothstep(.06, .012, abs(p.z)));
    q.col = mix(vec3(.06, .054, .05), vec3(.46, .44, .415), bare * .72); q.col *= .8 + .4 * s; q.rough = mix(.56, .3, bare) + .22 * (s - .5) + .1 * (b.w - .5); q.metal = .95; q.slope = a.xyz * .34 + b.xyz * .3; q.slope.z += (s - .5) * .1;`,
  // hand-made brick, sooted
  brick: `vec3 n = abs(vF); vec2 u = n.y > n.x && n.y > n.z ? p.xz : n.x > n.z ? p.zy : p.xy; u /= vec2(.235, .075); float r = floor(u.y); u.x += mod(r, 2.) * .5; vec2 c = floor(u), f = fract(u); vec4 a = rub(p * 1.5, w), b = rub(p * 7., w);
    vec2 e = min(f, 1. - f) * vec2(.235, .075) + (a.w - .5) * .006; float d = min(e.x, e.y), joint = 1. - smoothstep(.004, .009, d), one = dice(c), soot = smoothstep(.35, .75, slow(p * .5, w));
    q.col = mix(vec3(.19, .072, .042), vec3(.31, .15, .088), one * .6 + b.w * .3); q.col *= .68 + .55 * a.w; q.col = mix(q.col, vec3(.19, .17, .145), joint * .85); q.col *= 1. - .8 * soot * (.4 + .6 * uSoot); q.rough = .93; q.metal = 0.; q.slope = b.xyz * .9 + a.xyz * .5; vec2 up = e.x < e.y ? vec2(f.x < .5 ? 1. : -1., 0.) : vec2(0., f.y < .5 ? 1. : -1.); float lip = smoothstep(.002, .005, d) * (1. - smoothstep(.007, .011, d)); vec3 l = n.y > n.x && n.y > n.z ? vec3(up.x, 0., up.y) : n.x > n.z ? vec3(0., up.y, up.x) : vec3(up, 0.); q.slope += l * lip * .55;`,
  // old oak, grain along y
  wood: `vec3 l = p * vec3(9., .7, 9.); vec4 a = rub(l, w), b = rub(p * vec3(26., 1.6, 26.), w); float m = slow(p * 2.2, w), crack = smoothstep(.3, .22, a.w), ring = n0.y > .7 ? sin(length(p.xz) * 330. + a.w * 7.) * .5 + .5 : .5;
    q.col = mix(vec3(.058, .036, .021), vec3(.205, .128, .072), a.w * .7 + b.w * .3); q.col *= mix(1., .55 + .5 * ring, step(.7, n0.y)); q.col *= 1. - .7 * crack; q.col = mix(q.col, vec3(.02, .017, .015), smoothstep(.45, .8, m) * .65); q.rough = .82 - .12 * b.w; q.metal = 0.; q.slope = a.xyz * vec3(.8, .1, .8) + b.xyz * vec3(.4, .05, .4);`,
  // a wooden handle, dark from hands
  haft: `vec4 a = rub(p * vec3(2.4, 22., 22.), w); q.col = mix(vec3(.115, .062, .03), vec3(.27, .163, .088), a.w); q.rough = .48 + .2 * a.w; q.metal = 0.; q.slope = a.xyz * vec3(.05, .3, .3);`,
  // lime wash over a rough wall
  lime: `vec4 a = rub(p * .9, w), b = rub(p * 5., w); float m = slow(p * .7, w); q.col = mix(vec3(.33, .285, .225), vec3(.55, .5, .42), a.w * .6 + m * .4); q.col = mix(q.col, vec3(.2, .135, .09), smoothstep(.68, .8, m) * .7); q.rough = .95; q.metal = 0.; q.slope = a.xyz * .9 + b.xyz * .5;`,
  water: `vec2 u = p.xz * 2.4; vec2 i = texture2D(uGrain, u + uTime * vec2(.021, .013)).gb - .5, j = texture2D(uGrain, u * 1.9 - uTime * vec2(.017, .026)).gb - .5; q.col = vec3(.008, .009, .009); q.rough = .05; q.metal = 0.; q.slope = vec3(i.x + j.x, 0., i.y + j.y) * .22;`,
  // coal: black where it is dead, and lit from within where it burns
  coal: `vec4 a = rub(p * 7., w), b = rub(p * 26., w); float beat = .5 + .5 * sin(uTime * (1.1 + vH.y * 1.7) + vH.y * 40.) * .6, t = mix(600., 640. + 830. * uFire, vH.x) + (a.w - .5) * 330. - 150. * (1. - vH.x) + beat * 45. * uFire; float ash = smoothstep(.5, .72, b.w * .5 + a.w * .5) * (1. - uFire * .6);
    q.col = mix(vec3(.013, .012, .013), vec3(.27, .24, .22), ash * .55); q.rough = .8; q.metal = 0.; q.slope = a.xyz * 1.1 + b.xyz * .7; q.emit = glow(t) * (1. - .6 * ash) * .62;`,
  // the work itself: vH = heat / 1500, scale, burnt
  work: `vec4 a = rub(p * 9., w), b = rub(p * 34., w); float m = slow(p * 15., w), t = vH.x * 1500., crust = smoothstep(1.02 - vH.y, 1.16 - vH.y, a.w * .55 + m * .55), burnt = vH.z * smoothstep(.35, .6, b.w);
    q.col = mix(mix(vec3(.17, .165, .165), vec3(.1, .098, .105), b.w), vec3(.034, .034, .04), crust); q.col = mix(q.col, vec3(.05, .032, .026), burnt); q.rough = mix(.44, .74, crust) + .12 * (b.w - .5); q.metal = mix(.92, .5, crust); q.slope = a.xyz * (.28 + .3 * crust) + b.xyz * (.25 + .7 * burnt);
    q.emit = glow(t + (a.w - .5) * 70. - 55. * crust) * mix(1., .34, crust * (1. - .5 * smoothstep(1100., 1300., t))) * (1. - .55 * burnt);`,
} as const
export type SkinName = keyof typeof SKINS

export type World = ReturnType<typeof world>
/** What every surface knows: where the hot iron and the coals are, and how brightly they shine on it. */
export function world() {
  const u = { uGrain: { value: grain() }, uGlow: { value: glowMap() }, uA: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3() }, uHot: { value: new THREE.Vector3() }, uBed: { value: new THREE.Vector3(0, -9, 0) }, uCoals: { value: new THREE.Vector3() }, uTime: { value: 0 }, uFire: { value: 0 } }
  const skin = (name: SkinName, o: { soot?: number; side?: THREE.Side; own?: boolean; holes?: boolean } = {}) => {
    const m = new THREE.MeshStandardMaterial({ side: o.side ?? THREE.FrontSide }), hot = name === 'work', heat = hot || name === 'coal', hole = { uHole: { value: new THREE.Vector4(0, 0, 0, 0) } }; m.userData.hole = hole.uHole
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u, hole); const soot = (o.soot ?? 0.5).toFixed(2)
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vO, vW, vF, vH;${heat ? '\nattribute vec3 aHeat;' : ''}`).replace('#include <project_vertex>', `#include <project_vertex>\n vO = position; vF = normal; vec4 wp = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\n wp = instanceMatrix * wp;\n#endif\n vW = (modelMatrix * wp).xyz; vH = ${heat ? 'aHeat' : 'vec3(0.)'};`)
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${COMMON}\nuniform vec4 uHole; const float uSoot = ${soot};\nSkin feel() { Skin q; q.emit = vec3(0.); vec3 p = vO, n0 = normalize(vF), w = pow(abs(n0), vec3(4.)); w /= w.x + w.y + w.z; ${SKINS[name]} return q; }`)
        .replace('#include <map_fragment>', `${o.holes ? 'if (uHole.w > .001 && distance(vO.xz, uHole.xy) < uHole.z && abs(vF.y) > .5 && (uHole.w > .999 || vF.y < 0.)) discard;\n' : ''}Skin sk = feel(); diffuseColor.rgb = sk.col;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(sk.rough, .04, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = clamp(sk.metal, 0., 1.);')
        .replace('#include <normal_fragment_maps>', `{ vec3 g = sk.slope - vF * dot(sk.slope, vF); vec3 k = normalize(vF - g ${name === 'water' ? '' : '* 1.4'}); vec3 dx = dFdx(vO), dy = dFdy(vO), ex = dFdx(-vViewPosition), ey = dFdy(-vViewPosition);
          /* from the thing's own space into the eye's, by the two steps of the surface and its normal */
          vec3 N = normal, F = normalize(vF); vec3 d = k - F * dot(k, F); float A = dot(dx, dx), B = dot(dx, dy), C = dot(dy, dy), D = max(A * C - B * B, 1e-24), pa = dot(d, dx), pb = dot(d, dy); vec3 v = (ex * (C * pa - B * pb) + ey * (A * pb - B * pa)) / D; normal = normalize(N + v * faceDirection * min(1., 1.4 / max(length(v), 1e-4))); }`)
        .replace('#include <emissivemap_fragment>', `{ vec3 N = inverseTransformDirection(normal, viewMatrix), V = normalize(cameraPosition - vW), R = reflect(-V, N), f0 = mix(vec3(.04), sk.col, sk.metal), add = vec3(0.); float al = max(sk.rough * sk.rough, .012), F = pow(1. - max(dot(N, V), 0.), 5.);
          ${o.own ? '' : `if (uHot.r > .001) { for (int i = 0; i < 3; i++) { vec3 l = mix(uA, uB, (float(i) + .5) / 3.) - vW; float d2 = dot(l, l); add += sk.col * (1. - sk.metal * .55) * uHot * max(dot(N, l) / sqrt(d2) + .06, 0.) * .00042 / (d2 + .0005); }
            vec3 a = uA - vW, s = uB - uA; float rs = dot(R, s), t = clamp((dot(R, a) * rs - dot(a, s)) / max(dot(s, s) - rs * rs, 1e-6), 0., 1.); vec3 l = a + s * t; float d2 = dot(l, l), c = max(dot(R, l) / sqrt(d2), 0.), wide = al + .006 / sqrt(d2 + 1e-5); add += (f0 + (1. - f0) * F * (1. - sk.rough)) * uHot * exp((c - 1.) / (wide * wide) * .5) * min(1., al / wide) * .5 * smoothstep(0., .12, dot(N, normalize(l))); }`}
          { vec3 l = uBed - vW; float d2 = dot(l, l), dl = sqrt(d2); l /= dl; add += sk.col * (1. - sk.metal * .5) * uCoals * max(dot(N, l) * .85 + .15, 0.) * .05 / (d2 + .05); float wide = al + .14 / dl; add += (f0 + (1. - f0) * F * .5) * uCoals * exp((max(dot(R, l), 0.) - 1.) / (wide * wide) * .5) * min(1., al / wide) * .4 * step(0., dot(N, l)); }
          totalEmissiveRadiance = sk.emit + ${name === 'coal' ? 'vec3(0.)' : 'add'}; }`)
    }
    m.customProgramCacheKey = () => `strike-${name}-${o.soot ?? ''}-${o.own ?? ''}-${o.holes ?? ''}`; return m
  }
  return { u, skin, dispose: () => { u.uGrain.value.dispose(); u.uGlow.value.dispose() } }
}

/* ---- light that spills over in the eye: the picture is drawn once, its brightest parts are spread wide and laid over it */
const QUAD = 'varying vec2 vU; void main() { vU = uv; gl_Position = vec4(position.xy, 0., 1.); }'
export function bloom(stage: Stage) {
  const r = stage.renderer, half = { type: THREE.HalfFloatType, depthBuffer: false } as const, main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: stage.low ? 0 : 4 }), n = stage.low ? 4 : 6, down = Array.from({ length: n }, () => new THREE.WebGLRenderTarget(4, 4, half)), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), box = new THREE.PlaneGeometry(2, 2), size = new THREE.Vector2()
  const make = (frag: string, u: Record<string, THREE.IUniform>, o: Partial<THREE.ShaderMaterialParameters> = {}) => new THREE.ShaderMaterial({ vertexShader: QUAD, fragmentShader: `varying vec2 vU; uniform sampler2D uT; uniform vec2 uP; ${frag}`, uniforms: { uT: { value: null }, uP: { value: new THREE.Vector2() }, ...u }, depthTest: false, depthWrite: false, toneMapped: false, ...o })
  const shrink = make('uniform float uFirst; vec3 g(vec2 o) { vec3 c = texture2D(uT, vU + o * uP).rgb; return min(c, vec3(24.)); } void main() { vec3 c = g(vec2(0.)) * .25 + (g(vec2(1., 1.)) + g(vec2(-1., 1.)) + g(vec2(1., -1.)) + g(vec2(-1., -1.))) * .125 + (g(vec2(2., 0.)) + g(vec2(-2., 0.)) + g(vec2(0., 2.)) + g(vec2(0., -2.))) * .0625; if (uFirst > .5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.7, 2.4, l); } gl_FragColor = vec4(c, 1.); }', { uFirst: { value: 0 } })
  const grow = make('void main() { vec3 c = vec3(0.); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) c += texture2D(uT, vU + vec2(float(x), float(y)) * uP).rgb * (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.); gl_FragColor = vec4(c / 16. * .82, 1.); }', {}, { blending: THREE.AdditiveBlending, transparent: true })
  const last = make('uniform sampler2D uB; uniform float uTime; void main() { vec3 c = texture2D(uT, vU).rgb + texture2D(uB, vU).rgb * .085; vec2 e = (vU - .5) * vec2(1.05, 1.15); c *= 1. - .5 * smoothstep(.2, .85, length(e)); float n = fract(sin(dot(gl_FragCoord.xy + uTime * 61., vec2(12.9898, 78.233))) * 43758.5453) - .5; gl_FragColor = vec4(c, 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n gl_FragColor.rgb += n * .012; }', { uB: { value: down[0].texture }, uTime: { value: 0 } }, { toneMapped: true })
  const quad = new THREE.Mesh(box, last); quad.frustumCulled = false
  const pass = (m: THREE.ShaderMaterial, from: THREE.Texture | null, w: number, h: number, to: THREE.WebGLRenderTarget | null) => { m.uniforms.uT.value = from; m.uniforms.uP.value.set(1 / w, 1 / h); quad.material = m; r.setRenderTarget(to); r.render(quad, cam) }
  const fit = () => { r.getDrawingBufferSize(size); main.setSize(size.x, size.y); down.forEach((t, i) => t.setSize(Math.max(2, size.x >> (i + 1)), Math.max(2, size.y >> (i + 1)))) }
  const paint = (time: number) => {
    r.setRenderTarget(main); r.render(stage.scene, stage.camera); const auto = r.autoClear; let from: THREE.WebGLRenderTarget = main
    down.forEach((t, i) => { shrink.uniforms.uFirst.value = i ? 0 : 1; pass(shrink, from.texture, from.width, from.height, t); from = t }); r.autoClear = false
    for (let i = n - 1; i > 0; i--) pass(grow, down[i].texture, down[i].width, down[i].height, down[i - 1])
    r.autoClear = auto; last.uniforms.uTime.value = time; pass(last, main.texture, size.x, size.y, null)
  }
  return { fit, paint, dispose: () => { main.dispose(); down.forEach((t) => t.dispose()); box.dispose();[shrink, grow, last].forEach((m) => m.dispose()) } }
}
