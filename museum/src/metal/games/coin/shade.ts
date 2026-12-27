/** The surfaces that the smithy does not have: copper from the fire and from the die, the cut steel of the dies, clay, earth, a blue cloth. They read the same grain and the same light of the fire as the skins of Strike (../strike/shade). */
import * as THREE from 'three'
import type { World } from '../strike/shade'
import { HALF } from './design'

const COMMON = /* glsl */ `
uniform sampler2D uGrain, uGlow, uTop, uUnder; uniform vec3 uA, uB, uHot, uBed, uCoals; uniform float uTime, uPart, uScale, uBurnt, uWet, uMirror;
varying vec3 vO, vW, vF; varying float vSide; varying mat3 vM;
struct Skin { vec3 col, slope, emit; float rough, metal; };
vec4 rub(vec3 p, vec3 w) { vec4 a = texture2D(uGrain, p.zy), b = texture2D(uGrain, p.xz), c = texture2D(uGrain, p.xy); vec2 i = a.gb - .5, j = b.gb - .5, k = c.gb - .5; return vec4(vec3(0., i.y, i.x) * w.x + vec3(j.x, 0., j.y) * w.y + vec3(k.x, k.y, 0.) * w.z, a.r * w.x + b.r * w.y + c.r * w.z); }
float slow(vec3 p, vec3 w) { return texture2D(uGrain, p.zy).a * w.x + texture2D(uGrain, p.xz).a * w.y + texture2D(uGrain, p.xy).a * w.z; }
vec3 glow(float t) { return texture2D(uGlow, vec2(clamp((t - 500.) / 1000., .002, .998), .5)).rgb; }
/* copper in the coals: at first a deep dull red, late yellow */
vec3 ember(float t) { float k = clamp((t - 520.) / 560., 0., 1.); return vec3(3.6 * k * k + .5 * k, 1.9 * k * k * k, .55 * pow(k, 5.)); }
const float HALF = ${(HALF * 0.001).toFixed(4)};
vec2 spot(vec2 seen) { return seen / HALF * .5 + .5; }
/* what stands there: height, slope (as seen), how hard it was pressed */
vec4 field(sampler2D t, vec2 seen) { vec4 m = texture2D(t, spot(seen)); return vec4(m.r, (m.gb - .5) / .12, m.a); }
/* deep places beside high ones, where dirt and dark skin stay */
float hollow(sampler2D t, vec2 seen, float h) { return clamp((texture2D(t, spot(seen), 2.6).r * .6 + texture2D(t, spot(seen), 4.2).r * .6 - h) * 1.7, 0., 1.); }
`
const SKINS = {
  /** Copper. vSide: 1 the upper face, -1 the under one, between them the edge. */
  copper: `vec4 a = rub(p * 26., w), b = rub(p * 92., w); float m = slow(p * 21., w), face = step(.75, abs(vSide)), up = step(0., vSide); vec2 seen = vec2(mix(-p.x, p.x, up), -p.z); vec4 f = up > .5 ? field(uTop, seen) : field(uUnder, seen); f.x *= face; f.yz *= face; f.w *= face; float deep = (up > .5 ? hollow(uTop, seen, f.x) : hollow(uUnder, seen, f.x)) * face;
    vec2 s1 = vec2(p.x * 30. + p.z * 17., p.z * 260. - p.x * 90.), s2 = vec2(p.x * 41. - p.z * 23., p.z * 210. + p.x * 170.); float hair = texture2D(uGrain, s1).r * .5 + texture2D(uGrain, s2).r * .5;
    float dark = min(1., uScale * 1.35) * smoothstep(.22, .7, m * .6 + a.w * .4 + uScale * .3), worn = f.w * (.75 + .25 * f.x); dark *= 1. - .93 * worn; vec3 bare = mix(vec3(.56, .235, .13), vec3(.93, .53, .38), clamp(.25 + .75 * worn + (hair - .5) * .3, 0., 1.)), skin = mix(vec3(.075, .034, .026), vec3(.17, .062, .042), b.w);
    q.col = mix(bare * (.86 + .22 * a.w), skin, clamp(dark, 0., 1.)); q.col = mix(q.col, vec3(.1, .037, .024), deep * f.w * .5); q.col *= mix(1., .8 + .3 * hair, 1. - face); q.rough = mix(.5, .31, worn) + .3 * dark + .12 * (hair - .5) + .16 * deep; q.metal = 1. - .55 * clamp(dark, 0., 1.);
    vec3 cut = vec3(0.); if (face < .5) { float an = atan(p.z, p.x); float g = texture2D(uGrain, vec2(an * 5., p.y * 30.)).r; cut = vec3(-sin(an), 0., cos(an)) * (g - .5) * .9; }
    q.slope = vec3(mix(-1., 1., up) * f.y, 0., -f.z) * .52 + a.xyz * mix(.34, .07, f.w) + b.xyz * mix(.3, .06, f.w) + cut + (rub(p * 240., w).xyz * 1.6 + a.xyz) * uBurnt; q.col = mix(q.col, vec3(.09, .05, .045), uBurnt * .8 * b.w); q.col *= mix(1., .3, smoothstep(520., 660., uPart)); q.rough = mix(q.rough, mix(.06, .3, q.rough), uWet * .6); q.emit = ember(uPart + (a.w - .5) * 60. + (b.w - .5) * 25.) * (1. - .25 * dark);`,
  /** Steel, cut with the picture the other way round; the high ground between is bright from many blows. uTop holds the picture. */
  die: `vec4 a = rub(p * 17., w), b = rub(p * 70., w); float face = step(.9, abs(n0.y)) * step(length(p.xz), .0128) * step(abs(p.y), .003); vec2 seen = vec2(uMirror * p.x, -p.z); vec4 f = field(uTop, seen) * face; float d = f.x, wall = clamp(length(f.yz) * .45, 0., 1.), hair = texture2D(uGrain, vec2(p.x * 160. + p.z * 41., p.z * 21.)).r;
    q.col = mix(vec3(.17, .16, .155), vec3(.52, .505, .49), (1. - smoothstep(.04, .35, d)) * (.45 + .55 * a.w)); q.col *= .85 + .3 * hair; q.col = mix(q.col, vec3(.045, .04, .038), smoothstep(.1, .8, d) * .62); q.rough = mix(.27, .5, smoothstep(.05, .5, d)) + .16 * (hair - .5) + .1 * (b.w - .5); q.metal = .96; q.slope = -vec3(uMirror * f.y, 0., -f.z) * .5 * sign(n0.y + .001) + a.xyz * .1 + b.xyz * .12;`,
  /** Steel tools: ground, a little brown in places. */
  tool: `vec4 a = rub(p * 5., w), b = rub(p * 31., w); float m = slow(p * 7., w), hair = texture2D(uGrain, vec2(p.y * 90. + p.x * 9., p.z * 11. + p.x * 60.)).r, rust = smoothstep(.6, .82, m); q.col = mix(vec3(.2, .19, .185), vec3(.42, .41, .4), a.w * .6 + hair * .4); q.col = mix(q.col, vec3(.13, .07, .045), rust * .6); q.rough = .36 + .22 * (hair - .5) + .3 * rust; q.metal = .95 - .4 * rust; q.slope = a.xyz * .16 + b.xyz * .16;`,
  /** Old brass of the balance. */
  brass: `vec4 a = rub(p * 11., w), b = rub(p * 47., w); float m = slow(p * 8., w), old = smoothstep(.4, .72, m * .6 + b.w * .4); q.col = mix(vec3(.74, .5, .2), vec3(.2, .125, .055), old * .8); q.col *= .85 + .3 * a.w; q.rough = mix(.27, .58, old) + .1 * (b.w - .5); q.metal = 1. - .25 * old; q.slope = a.xyz * .16 + b.xyz * .14;`,
  clay: `vec4 a = rub(p * 5.2, w), b = rub(p * 21., w), c = rub(p * 57., w); float m = slow(p * 3.1, w); q.col = mix(vec3(.25, .17, .108), vec3(.385, .285, .19), a.w * .5 + b.w * .3 + m * .2) * (.82 + .3 * c.w); q.rough = .95; q.metal = 0.; q.slope = a.xyz * .62 + b.xyz * .6 + c.xyz * .28;`,
  earth: `vec4 a = rub(p * .9, w), b = rub(p * 5., w), c = rub(p * 19., w); float m = slow(p * .6, w); q.col = mix(vec3(.105, .062, .038), vec3(.215, .14, .088), a.w * .4 + b.w * .3 + m * .3) * (.8 + .4 * c.w); q.rough = .97; q.metal = 0.; q.slope = a.xyz * .4 + b.xyz * .5 + c.xyz * .45;`,
  /** Hand-woven cotton, dyed blue: warp and weft, uneven as a hand spins. */
  cloth: `vec2 u = vec2(vO.x, vO.y - vO.z) * 2500.; vec4 a = rub(p * 7., w); u += (vec2(texture2D(uGrain, u * .0009).r, texture2D(uGrain, u.yx * .0009).r) - .5) * 5.; float far = 1. - smoothstep(.2, .5, max(fwidth(u.x), fwidth(u.y))), over = mod(floor(u.x) + floor(u.y), 2.); vec2 f = fract(u) - .5; float th = over > .5 ? f.x : f.y, slub = texture2D(uGrain, over > .5 ? vec2(floor(u.x) * .173, u.y * .004) : vec2(u.x * .004, floor(u.y) * .137)).r, round = 1. - 3. * th * th;
    q.col = mix(vec3(.022, .036, .085), vec3(.05, .083, .17), slub * .7 + a.w * .3) * mix(.8, .5 + .5 * round, far); q.rough = .96; q.metal = 0.; q.slope = (over > .5 ? vec3(th, 0., 0.) : vec3(0., th, -th)) * .8 * far + a.xyz * .16;`,
  /** The sawn end of a tree: rings, cracks from the heart, marks of the tools that stood here, dark where hands and oil have been. */
  board: `vec2 c = p.xz - vec2(.045, -.06); vec4 a = rub(p * 6., w), b = rub(p * 34., w); float m = slow(p * 4.3, w), r = length(c) * (1. + .07 * (m - .5)) + .0012 * (a.w - .5), an = atan(c.y, c.x), up = step(.7, n0.y), ring = r * 110. + .55 * sin(r * 41. + 1.) + .3 * sin(r * 97.), tooth = fract(ring), late = smoothstep(.3, .88, tooth) * (1. - smoothstep(.88, 1., tooth)) * (.4 + .6 * fract(sin(floor(ring) * 12.99) * 437.5)); late *= 1. - smoothstep(.25, .7, fwidth(ring)); float ray = texture2D(uGrain, vec2(an * 9., r * 3.)).r, crack = 0.; for (int i = 0; i < 5; i++) { float k = float(i) * 1.31 + .4, d = abs(mod(an - k - .06 * (texture2D(uGrain, vec2(r * 4., k)).r - .5) + 3.14159, 6.28318) - 3.14159) * r, len = .05 + .19 * fract(k * 7.7); crack = max(crack, (1. - smoothstep(.0002, .0011 * (1. - .6 * r / len), d)) * step(r, len) * step(.006, r)); }
    float cut = smoothstep(.68, .76, texture2D(uGrain, vec2(p.x * 9. + p.z * 5., p.z * 90. - p.x * 60.)).r) * smoothstep(.5, .7, a.w); vec3 pale = mix(vec3(.19, .112, .062), vec3(.29, .18, .1), a.w * .6 + ray * .4); q.col = mix(pale, vec3(.105, .056, .03), late * .75); q.col *= .82 + .3 * b.w; q.col = mix(q.col, vec3(.07, .043, .027), smoothstep(.4, .75, m) * .65); q.col = mix(q.col, vec3(.02, .013, .009), crack * .9); q.col *= mix(.7, 1., up) * (1. - .28 * cut); q.rough = .74 + .14 * b.w - .12 * smoothstep(.45, .78, m); q.metal = 0.; q.slope = a.xyz * .1 + b.xyz * .2 + vec3(c.x, 0., c.y) / max(r, .002) * (late - .4) * .035 * up;`,
} as const
export type MintSkin = keyof typeof SKINS
export function mint(w: World) {
  const none = new THREE.DataTexture(new Uint8Array([0, 128, 128, 0]), 1, 1); none.needsUpdate = true
  /** `sides`: the shape says which face each point is on (aSide). */
  const skin = (name: MintSkin, o: { side?: THREE.Side; sides?: boolean; mirror?: boolean } = {}) => {
    const m = new THREE.MeshStandardMaterial({ side: o.side ?? THREE.FrontSide }), own = { uPart: { value: 0 }, uScale: { value: 0 }, uBurnt: { value: 0 }, uWet: { value: 0 }, uMirror: { value: o.mirror ? -1 : 1 }, uTop: { value: none as THREE.Texture }, uUnder: { value: none as THREE.Texture } }
    const lit = name === 'copper' ? '.22' : '1.', hot = name === 'copper' ? '0.' : '1.' // the glowing piece does not light itself
    m.onBeforeCompile = (s) => {
      const { uGrain, uGlow, uA, uB, uHot, uBed, uCoals, uTime } = w.u; Object.assign(s.uniforms, { uGrain, uGlow, uA, uB, uHot, uBed, uCoals, uTime }, own)
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vO, vW, vF; varying float vSide; varying mat3 vM;${o.sides ? '\nattribute float aSide;' : ''}`).replace('#include <project_vertex>', `#include <project_vertex>\n vO = position; vF = normal; vec4 wp = vec4(transformed, 1.); vM = mat3(modelViewMatrix); vW = (modelMatrix * wp).xyz; vSide = ${o.sides ? 'aSide' : '1.'};`)
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${COMMON}\nSkin feel() { Skin q; q.emit = vec3(0.); vec3 p = vO, n0 = normalize(vF), w = pow(abs(n0), vec3(4.)); w /= w.x + w.y + w.z; ${SKINS[name]} return q; }`)
        .replace('#include <map_fragment>', 'Skin sk = feel(); diffuseColor.rgb = sk.col;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(sk.rough, .05, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = clamp(sk.metal, 0., 1.);')
        .replace('#include <normal_fragment_maps>', '{ vec3 N0 = normalize(vF), g = sk.slope - N0 * dot(sk.slope, N0); normal = normalize(vM * normalize(N0 - g)) * faceDirection; }')
        .replace('#include <emissivemap_fragment>', `{ vec3 N = inverseTransformDirection(normal, viewMatrix), add = vec3(0.); if (uHot.r > .001) { vec3 l = uA - vW; float d2 = dot(l, l); add += sk.col * (1. - sk.metal * .5) * uHot * max(dot(N, l) / sqrt(d2) * .85 + .15, 0.) * ${hot} * .00025 / (d2 + .0003); }
          vec3 l = uBed - vW; float d2 = dot(l, l); add += sk.col * (1. - sk.metal * .4) * uCoals * ${lit} * max(dot(N, l) / sqrt(d2) * .85 + .15, 0.) * .045 / (d2 * (1. + d2 * .8) + .05); totalEmissiveRadiance = sk.emit + add; }`)
    }
    m.customProgramCacheKey = () => `coin-${name}-${o.sides ?? ''}`; m.userData.own = own; return m
  }
  return { skin, dispose: () => none.dispose() }
}
export type Own = { uPart: { value: number }; uScale: { value: number }; uBurnt: { value: number }; uWet: { value: number }; uTop: { value: THREE.Texture }; uUnder: { value: THREE.Texture } }
export const own = (m: THREE.Material) => m.userData.own as Own
/** A field of heights as a picture for the chip. */
export function relief(d: Uint8Array, n: number) { const t = new THREE.DataTexture(d as Uint8Array<ArrayBuffer>, n, n); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t }
