/** The surfaces of the bell maker's yard that the smithy does not have: wax, clay, earth, brass as it comes from the mould and as the file leaves it, and brass that runs. They read the same grain and the same light of the fire as the skins of Strike (../strike/shade). */
import * as THREE from 'three'
import type { World } from '../strike/shade'

const COMMON = /* glsl */ `
uniform sampler2D uGrain, uGlow; uniform vec3 uA, uB, uHot, uBed, uCoals; uniform float uTime, uBright, uWet, uBaked, uPart, uClay, uSlit; uniform vec2 uCut; uniform vec4 uCup, uVent[3];
varying vec3 vO, vW, vF; varying vec4 vA; varying float vFill; varying mat3 vM;
struct Skin { vec3 col, slope, emit; float rough, metal; };
vec4 rub(vec3 p, vec3 w) { vec4 a = texture2D(uGrain, p.zy), b = texture2D(uGrain, p.xz), c = texture2D(uGrain, p.xy); vec2 i = a.gb - .5, j = b.gb - .5, k = c.gb - .5; return vec4(vec3(0., i.y, i.x) * w.x + vec3(j.x, 0., j.y) * w.y + vec3(k.x, k.y, 0.) * w.z, a.r * w.x + b.r * w.y + c.r * w.z); }
float slow(vec3 p, vec3 w) { return texture2D(uGrain, p.zy).a * w.x + texture2D(uGrain, p.xz).a * w.y + texture2D(uGrain, p.xy).a * w.z; }
vec3 glow(float t) { return texture2D(uGlow, vec2(clamp((t - 500.) / 1000., .002, .998), .5)).rgb; }
vec3 dice(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
/* The threads of wax lie round about, one and a half millimetres each; the brass keeps them. x: 0 in the groove to 1 on the thread, yzw: slope */
vec4 thread(vec3 p, vec3 n, float wob) { if (vA.x < 0.) return vec4(1., 0., 0., 0.); float ph = vA.x / 1.55 + (wob - .5) * .5, far = 1. - smoothstep(.22, .62, fwidth(ph)); vec3 ring = normalize(vec3(p.z, 0., -p.x) + 1e-6), down = cross(ring, n); float a = ph * 6.28318; return vec4(mix(.62, .5 + .5 * cos(a), far), down * -sin(a) * far); }
/* Bubbles that stayed in the metal: round pits, more and wider where more air was caught. x: how deep, yzw: slope */
vec4 pits(vec3 p, float air) { vec4 q = vec4(0.); if (air < .02) return q; for (int s = 0; s < 2; s++) { float z = s == 0 ? 260. : 520.; vec3 g = p * z, c = floor(g), f = fract(g); for (int i = 0; i < 8; i++) { vec3 o = vec3(float(i & 1), float((i >> 1) & 1), float((i >> 2) & 1)) - step(f, vec3(.5)); vec3 h = dice(c + o + float(s) * 19.); if (h.x > air * .85) continue; vec3 d = o + .25 + .5 * h.yzx - f; float r = .2 + .3 * h.y, l = length(d), k = 1. - smoothstep(r * .62, r, l); if (k > q.x) q = vec4(k, -d / max(l, .001) * k * step(r * .4, l) * 1.6); } } return q; }
`
const SKINS = {
  /** Beeswax with resin: dark honey, a little light goes into it. */
  wax: `vec4 a = rub(p * 7., w), b = rub(p * 31., w), t = thread(p, n0, a.w); q.col = mix(vec3(.2, .08, .022), vec3(.42, .2, .062), a.w * .5 + b.w * .2 + .3 * t.x); q.col *= .62 + .38 * t.x; q.rough = .4 + .16 * (b.w - .5); q.metal = 0.; q.slope = t.yzw * .62 + a.xyz * .3 + b.xyz * .18; q.emit = q.col * vec3(.16, .1, .05);`,
  /** Clay with chopped husk: dark while wet, pale when dry, red and sooted from the fire. */
  clay: `vec4 a = rub(p * 5.2, w), b = rub(p * 21., w), c = rub(p * 57., w); float m = slow(p * 3.1, w);
    vec2 u = abs(n0.y) > .72 ? p.xz : abs(n0.z) > abs(n0.x) ? p.xy : p.zy; float husk = smoothstep(.7, .8, texture2D(uGrain, vec2(u.x * 9. + u.y * 5., u.y * 58. - u.x * 31.)).r) + smoothstep(.71, .8, texture2D(uGrain, vec2(u.x * 52. - u.y * 20. + .3, u.y * 8. + u.x * 7.)).r); husk = min(husk, 1.) * (1. - uBaked * .75);
    vec3 dry = mix(vec3(.25, .17, .108), vec3(.385, .285, .19), a.w * .5 + b.w * .3 + m * .2), wet = dry * vec3(.4, .37, .35), red = mix(vec3(.33, .145, .08), vec3(.2, .11, .075), a.w); q.col = mix(dry, wet, uWet * uClay); q.col = mix(q.col, red, uBaked * uClay * .85); q.col = mix(q.col, vec3(.022, .019, .017), uBaked * uClay * smoothstep(.45, .72, m * .7 + b.w * .3) * .82);
    q.col = mix(q.col, vec3(.5, .4, .24), husk * .5 * (1. - uWet * uClay * .6)); q.col *= .82 + .3 * c.w; q.rough = mix(.95, .5, uWet * uClay * (1. - .4 * b.w)); q.metal = 0.; q.slope = a.xyz * .62 + b.xyz * .6 + c.xyz * .28 + husk * b.xyz * .4; q.emit = glow(uPart + (a.w - .5) * 60.) * .5 * uClay;
    if (uSlit > .5) { q.col *= .8; q.slope *= .7; }`,
  /** Beaten earth. */
  earth: `vec4 a = rub(p * .9, w), b = rub(p * 5., w), c = rub(p * 19., w); float m = slow(p * .6, w); q.col = mix(vec3(.105, .062, .038), vec3(.215, .14, .088), a.w * .4 + b.w * .3 + m * .3) * (.8 + .4 * c.w); q.rough = .97; q.metal = 0.; q.slope = a.xyz * .4 + b.xyz * .5 + c.xyz * .45;`,
  sand: `vec4 a = rub(p * 3.4, w), b = rub(p * 24., w), c = rub(p * 88., w); if (p.y < (b.w * .55 + c.w * .45 - .34) * .012) discard; q.col = mix(vec3(.2, .145, .09), vec3(.39, .3, .2), c.w * .6 + a.w * .4); q.rough = 1.; q.metal = 0.; q.slope = a.xyz * .4 + b.xyz * .5 + c.xyz * .8;`,
  /** Brass: vA = place along the wall in mm, heat / 1500, seam, air. */
  brass: `vec4 a = rub(p * 11., w), b = rub(p * 43., w), t = thread(p, n0, a.w), h = pits(p, vA.w); float m = slow(p * 9., w), heat = max(vA.y * 1500., uPart), old = smoothstep(.3, .68, m * .62 + b.w * .38);
    float k = clamp(uBright * 1.75 - (1. - t.x) * .62 - old * .55 * (1. - uBright) - h.x, 0., 1.) * smoothstep(0., .12, uBright);
    vec3 raw = mix(vec3(.36, .215, .078), vec3(.058, .036, .024), old), fine = mix(vec3(.78, .5, .17), vec3(.93, .68, .3), .5 * a.w + .5 * b.w); raw *= .55 + .45 * t.x; fine *= .72 + .28 * t.x;
    float cold = vA.z * smoothstep(.25, .6, a.w * .5 + b.w * .5 + vA.z * .3); q.col = mix(raw, fine, k); q.col *= (1. - .72 * cold) * (1. - .86 * h.x); q.rough = mix(.62, .27, k) + .13 * (b.w - .5) + .25 * cold; q.metal = mix(.72, 1., k); q.slope = t.yzw * mix(.6, .42, k) + a.xyz * mix(.42, .14, k) + b.xyz * mix(.42, .1, k) + a.xyz * 1.7 * vA.z + h.yzw;
    float liquid = smoothstep(915., 960., heat); q.emit = glow(heat + (a.w - .5) * 60. * (1. - liquid)) * (1. - .7 * h.x) * mix(.75 + .25 * t.x, 1.1, liquid) + vec3(.5, .3, .05) * liquid; q.slope *= 1. - .6 * liquid;`,
  /** Molten brass seen from above: bright, with a skin of dross that drifts. */
  melt: `vec2 x = vW.xz * 13.; float n = texture2D(uGrain, x + vec2(uTime * .013, uTime * -.009)).r, m = texture2D(uGrain, x * 2.7 - vec2(uTime * .017, uTime * .012) + n * .22).a, skin = smoothstep(.5, .64, n * .55 + m * .45) * uWet; q.col = mix(vec3(.5, .33, .14), vec3(.1, .07, .05), skin); q.rough = mix(.12, .7, skin); q.metal = 1. - skin; q.slope = vec3(n - .5, 0., m - .5) * .3; q.emit = (glow(uPart) * 1.15 + vec3(.6, .36, .06)) * mix(1., .16, skin);`,
  /** The stream, brighter along its middle. */
  stream: `float rim = pow(max(dot(normalize(vM * n0), vec3(0., 0., 1.)), 0.), .7), n = texture2D(uGrain, vec2(atan(p.z, p.x) * .3, p.y * 4. + uTime * 2.6)).r; q.col = vec3(.5, .33, .14); q.rough = .2; q.metal = 1.; q.slope = vec3(0.); q.emit = (glow(uPart) * 1.2 + vec3(.7, .45, .08)) * (.55 + .6 * rim + .35 * (n - .5));`,
} as const
export type YardSkin = keyof typeof SKINS
export interface Knobs { uBright: { value: number }; uCut: { value: THREE.Vector2 }; uCup: { value: THREE.Vector4 }; uVent: { value: THREE.Vector4[] }; uWet: { value: number }; uBaked: { value: number }; uDross: { value: number } }
export function yard(w: World) {
  const knobs: Knobs = { uBright: { value: 0 }, uCut: { value: new THREE.Vector2(0, 0) }, uCup: { value: new THREE.Vector4(0, 0, 0, 0) }, uVent: { value: [0, 1, 2].map(() => new THREE.Vector4(0, 0, 0, 0)) }, uWet: { value: 1 }, uBaked: { value: 0 }, uDross: { value: 1 } }
  /** `clay`: whether it is the clay of the mould, which is wet, dries and burns; `cut`: whether it is opened to show the inside; `skin`: whether it has the measures of the wall in it; `slit`: the face of the cut. */
  const skin = (name: YardSkin, o: { side?: THREE.Side; clay?: boolean; cut?: boolean; skin?: boolean; slit?: boolean } = {}) => {
    const m = new THREE.MeshStandardMaterial({ side: o.side ?? THREE.FrontSide }), part = { value: 0 }; m.userData.part = part
    m.onBeforeCompile = (s) => {
      const { uGrain, uGlow, uA, uB, uHot, uBed, uCoals, uTime } = w.u; Object.assign(s.uniforms, { uGrain, uGlow, uA, uB, uHot, uBed, uCoals, uTime, uBright: knobs.uBright, uCut: knobs.uCut, uCup: knobs.uCup, uVent: knobs.uVent, uWet: name === 'melt' ? knobs.uDross : knobs.uWet, uBaked: knobs.uBaked, uPart: part, uClay: { value: o.clay ? 1 : 0 }, uSlit: { value: o.slit ? 1 : 0 } })
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vO, vW, vF; varying vec4 vA; varying float vFill; varying mat3 vM;${o.skin ? '\nattribute vec4 aWall; attribute float aFill;' : ''}`).replace('#include <project_vertex>', `#include <project_vertex>\n vO = position; vF = normal; vec4 wp = vec4(transformed, 1.); vM = mat3(modelViewMatrix);\n#ifdef USE_INSTANCING\n wp = instanceMatrix * wp; vM = vM * mat3(instanceMatrix); vO += instanceMatrix[3].xyz;\n#endif\n vW = (modelMatrix * wp).xyz; vA = ${o.skin ? 'aWall' : 'vec4(-1., 0., 0., 0.)'}; vFill = ${o.skin ? 'aFill' : '9.'};`)
      const holes = o.clay ? 'if (vO.y < -.011) { float y = clamp((-vO.y - .011) / .013, 0., 1.); if (uCup.z > 0. && distance(vO.xz, uCup.xy) < mix(.0024, uCup.z, y * y)) discard; for (int i = 0; i < 3; i++) if (uVent[i].z > 0. && distance(vO.xz, uVent[i].xy) < uVent[i].z) discard; }' : ''
      const cut = o.cut ? 'if (uCut.y > .001) { float a = atan(vO.z, vO.x); if (a < 0.) a += 6.28318; if (a > uCut.x && a < uCut.y) discard; }' : ''
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${COMMON}\nSkin feel() { Skin q; q.emit = vec3(0.); vec3 p = vO, n0 = normalize(vF), w = pow(abs(n0), vec3(4.)); w /= w.x + w.y + w.z; ${SKINS[name]} return q; }`)
        .replace('#include <map_fragment>', `${o.skin ? 'if (vFill < 2. && vFill + (texture2D(uGrain, vec2(atan(vO.z, vO.x) * .9, vO.y * 11.)).r - .5) * .7 < 0.) discard;\n' : ''}${holes}\n${cut}\nSkin sk = feel(); diffuseColor.rgb = sk.col;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(sk.rough, .05, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = clamp(sk.metal, 0., 1.);')
        .replace('#include <normal_fragment_maps>', '{ vec3 g = sk.slope - vF * dot(sk.slope, vF); normal = normalize(vM * normalize(vF - g)) * faceDirection; }')
        .replace('#include <emissivemap_fragment>', `{ vec3 N = inverseTransformDirection(normal, viewMatrix), add = vec3(0.); if (uHot.r > .001) { vec3 l = mix(uA, uB, .5) - vW; float d2 = dot(l, l); add += sk.col * (1. - sk.metal * .5) * uHot * max(dot(N, l) / sqrt(d2) * .85 + .15, 0.) * .0011 / (d2 + .0012); }
          vec3 l = uBed - vW; float d2 = dot(l, l); add += sk.col * (1. - sk.metal * .4) * uCoals * max(dot(N, l) / sqrt(d2) * .85 + .15, 0.) * .045 / (d2 * (1. + d2 * .8) + .05); totalEmissiveRadiance = sk.emit + add; }`)
    }
    m.customProgramCacheKey = () => `pour-${name}-${o.clay ?? ''}-${o.cut ?? ''}-${o.skin ?? ''}`; return m
  }
  /** For the shadow: what the skin leaves out throws none. */
  const shade = (cut: boolean) => { const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); m.onBeforeCompile = (s) => { s.uniforms.uCut = knobs.uCut; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aFill; varying float vFill; varying vec3 vO;').replace('#include <project_vertex>', '#include <project_vertex>\n vFill = aFill; vO = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFill; varying vec3 vO; uniform vec2 uCut;').replace('#include <map_fragment>', `if (vFill < 0.) discard;${cut ? ' if (uCut.y > .001) { float a = atan(vO.z, vO.x); if (a < 0.) a += 6.28318; if (a > uCut.x && a < uCut.y) discard; }' : ''}`) }; m.customProgramCacheKey = () => `pour-shadow-${cut}`; return m }
  return { knobs, skin, shade }
}
