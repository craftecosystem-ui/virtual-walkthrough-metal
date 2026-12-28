/** What the light meets here: the copper with its furrows, the pitch that shines when it is warm, the flame, and the workshop that the copper mirrors. */
import * as THREE from 'three'
import { HALF } from './rules'
import type { Drawing } from './motif'

/** The drawing as it is inked on the copper. */
export function ink(d: Drawing): THREE.CanvasTexture {
  const c = document.createElement('canvas'), n = (c.width = c.height = 1024), x = c.getContext('2d')!, k = n / (2 * HALF); x.fillStyle = '#000'; x.fillRect(0, 0, n, n); x.strokeStyle = '#fff'; x.lineCap = x.lineJoin = 'round'
  for (const l of d.lines) { x.lineWidth = (l.vein ? 0.34 : 0.46) * k; x.beginPath(); l.pts.forEach(([u, v], i) => x[i ? 'lineTo' : 'moveTo']((u + HALF) * k, (HALF - v) * k)); if (!l.vein) x.closePath(); x.stroke() } const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t
}
export const TEARS = 6
export function copper(grain: THREE.IUniform, slopes: THREE.Texture, drawn: THREE.Texture) {
  const u = { uGrain: grain, uSlopes: { value: slopes }, uInk: { value: drawn }, uDrawn: { value: 1 }, uOld: { value: 0.35 }, uHeat: { value: 0 }, uSpot: { value: new THREE.Vector4(0, 0, 0, 0) }, uTear: { value: Array.from({ length: TEARS }, () => new THREE.Vector4(999, 0, 1, 0)) } }
  const m = new THREE.MeshStandardMaterial({ metalness: 1, roughness: 0.3 })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aMM; varying vec3 vMM, vX, vY, vZ;').replace('#include <project_vertex>', '#include <project_vertex>\n vMM = aMM; vX = normalMatrix * vec3(1., 0., 0.); vY = normalMatrix * vec3(0., 1., 0.); vZ = normalMatrix * vec3(0., 0., 1.);')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D uGrain, uSlopes, uInk; uniform float uDrawn, uOld, uHeat; uniform vec4 uSpot, uTear[${TEARS}]; varying vec3 vMM, vX, vY, vZ;`)
      .replace('#include <map_fragment>', `
 vec2 mm = vMM.xy, uv = mm / ${(2 * HALF).toFixed(1)} + .5; vec4 lie = texture2D(uSlopes, uv), ga = texture2D(uGrain, mm * .007 + .1), gb = texture2D(uGrain, mm * .031 + .3), gc = texture2D(uGrain, mm * vec2(.16, .1)); float torn = 0.;
 for (int i = 0; i < ${TEARS}; i++) { vec4 t = uTear[i]; vec2 d = mm - t.xy; float a = dot(d, t.zw), b = abs(dot(d, vec2(-t.w, t.z)) + (gb.r - .5) * 1.6), gap = .75 * (1. - a * a / 9.); if (b < gap) discard; torn = max(torn, 1. - smoothstep(gap, gap + .8, b)); }
 float side = vMM.z, deep = clamp(lie.b * side * 3.2, -1., 1.), old = uOld * clamp(.28 + .5 * ga.a + .35 * (gb.r - .5) + 1.5 * max(deep, 0.) - .7 * max(-deep, 0.), 0., 1.), line = abs(side) > .5 ? texture2D(uInk, uv).r * uDrawn : 0.;
 vec3 bare = vec3(.94, .43, .27) * (.94 + .1 * gb.a), worn = mix(vec3(.4, .16, .1), vec3(.11, .06, .05), smoothstep(.2, .9, old)); diffuseColor.rgb = mix(bare, worn, smoothstep(.06, .85, old)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.025, .02, .022), line * .85); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.09, .04, .03), torn * .6);
 if (uSpot.w > 0.) { float d = abs(length(mm - uSpot.xy) - uSpot.z); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.85, .82, .74), (1. - smoothstep(.14, .32, d)) * uSpot.w); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(.17 + .1 * gb.r + .3 * old + .35 * line, .05, 1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = clamp(1. - .3 * old - .8 * line, 0., 1.);')
      .replace('#include <normal_fragment_maps>', 'if (abs(side) > .5) { vec2 g = lie.xy + (gc.gb - .5) * .035 + (gb.gb - .5) * .02; normal = normalize(-g.x * normalize(vX) - g.y * normalize(vY) + normalize(vZ)) * side; }')
      .replace('#include <emissivemap_fragment>', 'if (uHeat > 0.) { float k = clamp(uHeat * 1.5 - .5 * length(mm - vec2(10., -6.)) / 48. - .12 * ga.r, 0., 1.); diffuseColor.rgb *= 1. - .93 * k; totalEmissiveRadiance += vec3(.52, .024, .002) * k * k * (.7 + .5 * ga.r); }')
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.rgb = min(gl_FragColor.rgb, vec3(3.));')
  }
  m.customProgramCacheKey = () => 'chase-copper'; return { m, u }
}
/** Pitch: dull when it is cold, glossy when it is soft, blistered where it was burnt. */
export function pitch(grain: THREE.IUniform) {
  const u = { uGrain: grain, uWarm: { value: 0 }, uBurnt: { value: 0 } }, m = new THREE.MeshStandardMaterial({ color: '#17100c', roughness: 0.6 })
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO, vX, vY;').replace('#include <project_vertex>', '#include <project_vertex>\n vO = position * 1000.; vX = normalMatrix * vec3(1., 0., 0.); vY = normalMatrix * vec3(0., 0., 1.);')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uGrain; uniform float uWarm, uBurnt; varying vec3 vO, vX, vY;').replace('#include <map_fragment>', 'vec4 a = texture2D(uGrain, vO.xz * .006), b = texture2D(uGrain, vO.xz * .029 + .2); float ash = uBurnt * smoothstep(.45, .7, a.r * .5 + b.a * .5); diffuseColor.rgb = mix(diffuseColor.rgb * (.75 + .6 * a.a), vec3(.09, .08, .075), ash * .8);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(mix(.62 + .2 * b.r, .1 + .1 * a.r, uWarm) + .5 * ash, .05, 1.);').replace('#include <normal_fragment_maps>', '{ vec2 g = (a.gb - .5) * mix(.32, .2, uWarm) + (b.gb - .5) * (mix(.4, .05, uWarm) + ash); normal = normalize(normal - g.x * vX - g.y * vY); }') }
  m.customProgramCacheKey = () => 'chase-pitch'; return { m, u }
}
/** The gas flame: a sharp blue cone in a long pale one. The mesh is a plane that always turns to the eye. */
export const flame = (time: THREE.IUniform, grain: THREE.IUniform) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: time, uGrain: grain, uOn: { value: 0 } }, vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 vU; uniform float uTime, uOn; uniform sampler2D uGrain; void main() { float y = vU.y, n = texture2D(uGrain, vec2(vU.x * .2, y * .25 - uTime * 1.1)).r - .5, x = abs((vU.x - .5) * 2. + n * .7 * y), out1 = (1. - smoothstep(.0, .16 + .75 * sqrt(y) * (1.05 - y), x)) * (1. - smoothstep(.45, 1., y)) * smoothstep(0., .03, y), core = (1. - smoothstep(0., .2 * (1. - y / .4), x)) * step(y, .4); vec3 c = mix(vec3(.16, .3, .95), vec3(1.6, .62, .16), smoothstep(.25, .85, y + n * .3)) * out1 * .75 + vec3(.5, .95, 2.4) * core; gl_FragColor = vec4(c * uOn, 1.); }' })
/** An open workshop, as the metal sees it: daylight through a wide door, a small window behind, a warm floor. */
export function room(r: THREE.WebGLRenderer): THREE.Texture {
  const s = new THREE.Scene(), g = new THREE.BoxGeometry(), mats: THREE.Material[] = [], box = (c: string, k: number, p: [number, number, number], z: [number, number, number]) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); mats.push(m.material); m.position.set(...p); m.scale.set(...z); s.add(m) }
  box('#4a3a2e', 0.5, [0, 0, 0], [18, 10, 18]); box('#8a6646', 0.85, [0, -4.8, 0], [17, 0.1, 17]); box('#fff0da', 6.4, [-8.4, 1.9, -1.6], [0.2, 4.6, 5]); box('#241a14', 0.3, [-8.1, 1.9, -1.8], [0.2, 4.8, 0.34]); box('#fff6e8', 1.25, [1, 4.8, -2.5], [5, 0.1, 3.4]); box('#241a14', 0.4, [1, 4.7, -2.5], [5, 0.1, 0.4]); box('#bcd2ff', 3.4, [6.4, 2.6, -7.4], [2.6, 2.8, 0.2]); box('#ffe8c8', 1.7, [2.2, 0.6, 8.4], [4.6, 3.6, 0.2])
  const p = new THREE.PMREMGenerator(r), t = p.fromScene(s, 0.012).texture; p.dispose(); g.dispose(); mats.forEach((m) => m.dispose()); return t
}
