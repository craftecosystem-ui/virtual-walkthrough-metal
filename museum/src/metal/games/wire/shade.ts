/** Silver and gold: drawn, twisted, blackened by the flame, glowing, and bright again. The bench, the steel and the spilling light are those of Strike. */
import * as THREE from 'three'
import type { World } from '../strike/shade'
import type { Metal } from './rules'

export const TINT: Record<Metal, [number, number, number]> = { silver: [0.94, 0.915, 0.87], gold: [1, 0.7, 0.29] }
export const RING = 24
export interface Tone { uTint: { value: THREE.Color }; uRing: { value: number[] }; uCells: { value: THREE.Vector4[] }; uDark: { value: number }; uShine: { value: number }; /** how broad one point of the picture is, a metre away */ uPoint: { value: number } }
export const tone = (): Tone => ({ uTint: { value: new THREE.Color(...TINT.silver) }, uRing: { value: new Array<number>(RING).fill(0) }, uCells: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, uDark: { value: 0 }, uShine: { value: 0 }, uPoint: { value: 0 } })
/** `rope`: two strands twisted; `where`: which places its heat is read from. uRing holds heat / 1000 round the coil, uCells the place of each scroll, its heat and how black it is. A thin wire is drawn half a point broader on each side and fades there by the share of the point it truly covers: it is never thinner than a point, only paler. */
export function jewel(w: World, u: Tone, o: { rope?: number; where?: 'ring' | 'leaf' } = {}): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ metalness: 1, roughness: 0.3, transparent: true, envMapIntensity: 0.36 }), rope = (o.rope ?? 0).toFixed(2)
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, { uGrain: w.u.uGrain, uBed: w.u.uBed, uCoals: w.u.uCoals })
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aU; attribute vec3 aT; attribute float aR; uniform float uPoint; varying vec2 vEdge; varying vec2 vU; varying vec3 vT, vO, vW;').replace('#include <project_vertex>', 'float big = length(modelMatrix[0].xyz), dot1 = uPoint * -(modelViewMatrix * vec4(transformed, 1.)).z, thin = aR * big / max(dot1, 1e-9), more = .5 * (1. - smoothstep(3., 6., thin)); transformed += normal * more * dot1 / big; vEdge = vec2(thin, more);\n#include <project_vertex>\n vU = aU; vT = normalMatrix * aT; vO = position; vW = (modelMatrix * vec4(transformed, 1.)).xyz;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D uGrain; uniform vec3 uTint, uBed, uCoals; uniform float uRing[${RING}], uDark, uShine; uniform vec4 uCells[8]; varying vec2 vEdge; varying vec2 vU; varying vec3 vT, vO, vW; const float ROPE = ${rope};
      vec2 state() { ${o.where === 'ring' ? `float a = fract(atan(vO.y, vO.x) / 6.2832) * ${RING}.; int i = int(a) % ${RING}; float t = mix(uRing[i], uRing[(i + 1) % ${RING}], fract(a)); return vec2(t, uDark);` : o.where === 'leaf' ? 'float n = 1e-5; vec2 s = vec2(0.); for (int i = 0; i < 8; i++) { vec2 d = vO.xy - uCells[i].xy; float k = exp(-dot(d, d) * 16000.); n += k; s += uCells[i].zw * k; } return s / n;' : 'return vec2(0., uDark);'} }
      vec3 dull(float t) { float b = smoothstep(.78, 1.02, t); return vec3(.5, .022, .003) * smoothstep(.46, .66, t) + vec3(4.6, .6, .04) * pow(smoothstep(.64, .9, t), 1.4) + vec3(5., 3.4, .9) * b * b; }`)
      .replace('#include <map_fragment>', `vec2 st = state(); float turn = vU.y * 6.2832 + vU.x * 2.7, cosa = cos(turn), sina = sin(turn), near = 1. - smoothstep(.6, 1.5, fwidth(vU.x) * 2.7 + fwidth(vU.y) * 3.), close = 1. - smoothstep(.05, .2, fwidth(vU.y)), n1 = texture2D(uGrain, vec2(vU.x * .013, vU.y * .5)).a, n2 = texture2D(uGrain, vec2(vU.x * .11, vU.y * 1.3)).r;
        float black = clamp(st.y * smoothstep(.12, .62, st.y * .75 + n1 * .5) * 1.15, 0., 1.) * (1. - uShine);
        diffuseColor.rgb = mix(uTint, uTint * vec3(.12, .1, .1), black); diffuseColor.rgb *= mix(1., mix(.84, .3 + .7 * smoothstep(.02, .62, abs(cosa)), near), ROPE); 
        { vec3 T = normalize(vT), V = normalize(vViewPosition); V = normalize(V - T * dot(T, V)); float x = sqrt(max(0., 1. - pow(max(dot(normalize(vNormal), V), 0.), 2.))), full = clamp(vEdge.x + .5 - x * (vEdge.x + vEdge.y), 0., 1.); diffuseColor.a *= mix(1., pow(full, 1.6), min(1., vEdge.y * 2.)); if (diffuseColor.a < .03) discard; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(.27, .15, uShine) + .14 * (n2 - .5) + .05 * ROPE, .62, black);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(1., .7, black);')
      .replace('#include <normal_fragment_maps>', `{ vec3 T = normalize(vT), B = normalize(cross(normal, T)); float hair = texture2D(uGrain, vec2(vU.x * .006, vU.y * 3.1)).g - .5, soft = texture2D(uGrain, vec2(vU.x * .037, vU.y * .3)).b - .5, dh = -sina * (cosa < 0. ? -1. : 1.);
        normal = normalize(normal + B * hair * .3 * (1. - ROPE) * close + T * soft * .22 * close - (B * .85 + T * .5) * dh * ROPE * near); }`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n { vec3 ax = dFdx(normal), ay = dFdy(normal); float a2 = material.roughness * material.roughness; material.roughness = sqrt(sqrt(min(1., a2 * a2 + min(.36, .5 * (dot(ax, ax) + dot(ay, ay)))))); } // a wire a few points wide glitters otherwise')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directSpecular *= .4;')
      .replace('#include <opaque_fragment>', '{ float b = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)), lid = b > .6 ? .6 + .6 * (1. - exp((.6 - b) / .6)) : b; outgoingLight *= mix(1., lid / max(b, 1e-4), (1. - close) * (1. - smoothstep(.4, .5, st.x))); outgoingLight *= mix(1., .58, (1. - smoothstep(.8, 2.2, vEdge.x)) * (1. - smoothstep(.4, .5, st.x))); }\n#include <opaque_fragment>') // far brighter than white, its edge could not be softened
      .replace('#include <emissivemap_fragment>', `{ vec3 l = uBed - vW; float d2 = dot(l, l); l /= sqrt(d2); vec3 N = inverseTransformDirection(normal, viewMatrix), V = normalize(cameraPosition - vW); float g = max(dot(reflect(-V, N), l), 0.);
        totalEmissiveRadiance = dull(st.x) * (1. - .35 * n1 * black) + diffuseColor.rgb * uCoals * (pow(g, 14.) * .5 + .1 * max(dot(N, l), 0.)) * .0024 / (d2 + .0016); }`)
  }
  m.customProgramCacheKey = () => `wire-${rope}-${o.where ?? ''}`; return m
}

/* charcoal: short splits across the fibres, and a breath of ash that lies in the grain */
const CHAR = `
        float band = cs * 150., nr = floor(band), on = band - nr, step1 = l * 62. + fract(sin(nr * 91.7) * 4375.) * 7., cell = floor(step1), luck = fract(sin(cell * 12.99 + nr * 78.23) * 4375.85), where = .2 + .6 * fract(luck * 7.3), off = step1 - cell - where + (fib.r - .5) * .1 + (hair.r - .5) * .03, reach = min(on, 1. - on) * 2.;
        float split = step(.42, luck) * (1. - smoothstep(.006, .012 + fwidth(step1) * .8 + .016 * reach, abs(off))) * smoothstep(0., .35, reach), ash = smoothstep(.6, .82, hair.r * .6 + fib.r * .4) * smoothstep(.35, .7, pit.r);
        diffuseColor.rgb *= 1. - .85 * split; diffuseColor.rgb += vec3(.03, .031, .033) * ash * (1. - split);`
/** Wood seen from a hand's breadth: rings, fibres and open pores. `along`: which way the thing's own grain runs; `pale` and `deep`: its light and dark wood; `worn`: how blotched it is by years of work; `char`: burnt to charcoal, cracked across its grain. The grain is read in rows, each begun at another place, so that it never comes again side by side. */
export function timber(w: World, o: { along: 'x' | 'y' | 'z'; pale: number; deep: number; rough?: number; worn?: number; char?: boolean }): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ metalness: 0, roughness: o.rough ?? 0.62 }), turn = { x: 'xyz', y: 'yzx', z: 'zxy' }[o.along], back = { x: 'xyz', y: 'zxy', z: 'yzx' }[o.along], worn = (o.worn ?? 0.2).toFixed(2), u = { uPale: { value: new THREE.Color(o.pale) }, uDeep: { value: new THREE.Color(o.deep) } }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, { uGrain: w.u.uGrain, uBed: w.u.uBed, uCoals: w.u.uCoals })
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO, vF, vW;').replace('#include <project_vertex>', '#include <project_vertex>\n vO = position; vF = normal; vW = (modelMatrix * vec4(transformed, 1.)).xyz;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uGrain; uniform vec3 uPale, uDeep, uBed, uCoals; uniform mat3 normalMatrix; varying vec3 vO, vF, vW;\nvec4 rows(vec2 q) { float r = floor(q.y); vec2 at = fract(sin(vec2(r, r + 1.) * 127.1 + 3.7) * 4375.85), gx = dFdx(q), gy = dFdy(q); return mix(textureGrad(uGrain, q + vec2(at.x, 0.), gx, gy), textureGrad(uGrain, q + vec2(at.y, 0.), gx, gy), smoothstep(.6, 1., q.y - r)); }')
      .replace('#include <map_fragment>', `vec3 p = vO.${turn}, f = abs(vF.${turn}); bool side = f.y > f.z, cut = f.x > .72; float l = p.x, c = side ? p.z : p.y, e = side ? p.y : p.z;
        float sway = (texture2D(uGrain, vec2(l * .9, c * 1.7)).a - .5) * .022, bow = (texture2D(uGrain, vec2(l * 3.1 + .4, c * 5.)).a - .5) * .0035, r = cut ? length(vec2(p.y + .021, p.z - .034)) + bow : c + sway + bow + e * .4;
        float year = fract(r * 235.), late = mix(smoothstep(.25, .93, year) * (1. - smoothstep(.95, 1., year)), .34, smoothstep(.12, .6, fwidth(r * 235.))), cs = c + sway;
        vec4 fib = rows(cut ? p.yz * 34. : vec2(l * 2.3, cs * 41.)), hair = rows(cut ? p.yz * 90. : vec2(l * 7.5, cs * 118.)), pit = rows(cut ? p.yz * 70. + .3 : vec2(l * 9. + .37, cs * 74.)); float pore = smoothstep(.63, .75, pit.a) * (.35 + .65 * (1. - late)), old = smoothstep(.42, .8, rows(vec2(l * 1.6, c * 3.3) + e).a);
        diffuseColor.rgb = mix(uPale, uDeep, clamp(late * .5 + (fib.r - .5) * .75 + (hair.r - .5) * .5 + .18, 0., 1.)); diffuseColor.rgb *= (1. - .5 * pore) * (1. - ${worn} * old) * (cut ? .72 : 1.);${o.char ? CHAR : ''}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(roughness + .16 * (hair.r - .5) + .18 * pore - .1 * late, .2, 1.);')
      .replace('#include <normal_fragment_maps>', '{ vec3 a = cut ? vec3(0., 1., 0.) : side ? vec3(0., 0., 1.) : vec3(0., 1., 0.); normal = normalize(normal - normalize(normalMatrix * a.' + back + ') * ((fib.b - .5) * .34 + (hair.b - .5) * .3 + (pit.b - .5) * pore * .5)); }' + (o.char ? ' normal = normalize(normal + normalize(normalMatrix * vec3(1., 0., 0.)) * sign(off) * split * .5);' : ''))
      .replace('#include <lights_fragment_end>', o.char ? '#include <lights_fragment_end>' : '#include <lights_fragment_end>\n reflectedLight.directSpecular = dot(reflectedLight.directSpecular, vec3(.3333)) * vec3(.8, .68, .55); reflectedLight.indirectSpecular = dot(reflectedLight.indirectSpecular, vec3(.3333)) * vec3(.8, .68, .55); // polished by hands, it mirrors warmly')
      .replace('#include <emissivemap_fragment>', 'vec3 toBed = uBed - vW; float far2 = dot(toBed, toBed); totalEmissiveRadiance += diffuseColor.rgb * uCoals * max(dot(inverseTransformDirection(normal, viewMatrix), toBed / sqrt(far2)) * .9 + .1, 0.) * .045 / (far2 * (1. + far2 * .8) + .05);')
  }
  m.customProgramCacheKey = () => `wire-timber-${o.along}-${worn}-${o.char ?? ''}`; return m
}

/** What silver and gold mirror: a silversmith's window, large pale fields with dark ones between. The studio of the kit is for iron and wood; in it the thin wires look like copper. */
export function pane(r: THREE.WebGLRenderer): THREE.Texture {
  const s = new THREE.Scene(), g = new THREE.BoxGeometry(), box = (c: string, k: number, p: [number, number, number], z: [number, number, number]) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...p); m.scale.set(...z); s.add(m) }
  box('#6a625a', 0.42, [0, 0, 0], [20, 14, 20]); box('#fff3e2', 3.6, [-3, 6.4, 1], [8, 0.1, 9]); box('#e6edff', 3.2, [8.8, 2.5, 1], [0.1, 5, 6]); box('#ffe2bd', 3.4, [-8.8, 2, 3], [0.1, 5, 5]); box('#fff1df', 1.7, [0, 2.5, 9], [5, 3.5, 0.1]); box('#110d0a', 1, [3.6, 3, 9], [1.6, 8, 0.2]); box('#110d0a', 1, [-4, 3, 9], [1.4, 8, 0.2])
  const p = new THREE.PMREMGenerator(r), t = p.fromScene(s, 0.015).texture; p.dispose(); s.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; m?.dispose() }); g.dispose(); return t
}
/** Fine scratches, all in one direction, for steel that is ground and used. */
export function ground(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d')!; x.fillStyle = '#808080'; x.fillRect(0, 0, 512, 512); let q = 11; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 2600; i++) { const y = rnd() * 512, a = rnd() * 512, l = 40 + rnd() * 300; x.strokeStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '0,0,0'},${0.04 + rnd() * 0.12})`; x.lineWidth = 0.5 + rnd(); x.beginPath(); x.moveTo(a, y); x.lineTo(a + l, y + (rnd() - 0.5) * 6); x.stroke() }
  for (let i = 0; i < 46; i++) { const y = rnd() * 512, a = rnd() * 512, r = 5 + rnd() * 15, e = x.createRadialGradient(a, y, 0, a, y, r); e.addColorStop(0, 'rgba(20,20,20,.3)'); e.addColorStop(1, 'rgba(20,20,20,0)'); x.fillStyle = e; x.fillRect(a - r, y - r, r * 2, r * 2) }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t
}
/** The flame from the blowpipe: a sheet that always stands across the look, from its mouth (uFrom) to where it is held (uTo). */
export function flame(w: World) {
  const u = { uTime: w.u.uTime, uGrain: w.u.uGrain, uFrom: { value: new THREE.Vector3() }, uTo: { value: new THREE.Vector3() }, uOn: { value: 0 } }, g = new THREE.PlaneGeometry(1, 1, 24, 1); g.translate(0.5, 0, 0)
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: u,
    vertexShader: 'uniform vec3 uFrom, uTo; varying vec2 vU; void main() { vec3 a = uTo - uFrom, p = uFrom + a * position.x * 1.22, s = normalize(cross(a, cameraPosition - p)); vU = vec2(position.x, position.y * 2.); gl_Position = projectionMatrix * viewMatrix * vec4(p + s * position.y * length(a) * .5, 1.); }',
    fragmentShader: `uniform sampler2D uGrain; uniform float uTime, uOn; varying vec2 vU; void main() { float x = vU.x, n = texture2D(uGrain, vec2(x * .3 - uTime * .9, vU.y * .22 + uTime * .07)).r - .5, m = texture2D(uGrain, vec2(x * .7 - uTime * 1.9, vU.y * .4)).r - .5, y = vU.y + (n * .5 + m * .28) * x;
      float wide = .05 + .5 * pow(x, .8) * (1. - .35 * x), core = 1. - smoothstep(.0, .055 + .045 * x, abs(y) + max(0., x - .42) * .4), body = (1. - smoothstep(wide * .25, wide, abs(y))) * smoothstep(0., .1, x) * (1. - smoothstep(.6, .97, x + m * .3)) * (1. - smoothstep(.8, 1., x)) * (1. - smoothstep(.7, 1., abs(vU.y)));
      vec3 c = mix(vec3(.16, .34, 1.5), vec3(2.3, .8, .2), smoothstep(.2, .85, x)) * body * .55 + vec3(.6, 1.1, 2.6) * core * (1. - smoothstep(.36, .5, x)); gl_FragColor = vec4(c * uOn, 1.); }` })
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 6; return { mesh, u }
}
