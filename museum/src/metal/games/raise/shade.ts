/** The skin of the sheet: copper or brass, its fire skin, its glow, the hammer's marks, a chalk ring and a scribed line; and the workshop that it mirrors. */
import * as THREE from 'three'
import { R0, type Metal } from './rules'

/** Fresh metal, as linear light. */
export const BARE: Record<Metal, [number, number, number]> = { copper: [0.95, 0.56, 0.41], brass: [0.89, 0.68, 0.32] }
export const CRACKS = 6
export function skin(grain: THREE.IUniform, marks: THREE.Texture) {
  const u = { uGrain: grain, uMarks: { value: marks }, uBare: { value: new THREE.Vector3(...BARE.copper) }, uRing: { value: new THREE.Vector4(0, 0, 0, 0) }, uLine: { value: new THREE.Vector3(0, 0, 0) }, uBurnt: { value: 0 }, uCrack: { value: Array.from({ length: CRACKS }, () => new THREE.Vector4(1, 0, 999, 0)) } }
  const m = new THREE.MeshStandardMaterial({ metalness: 1, roughness: 0.3 })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aT; attribute vec4 aS; attribute vec2 aH; varying vec3 vT, vP; varying vec4 vS; varying vec2 vH;').replace('#include <project_vertex>', '#include <project_vertex>\n vT = normalMatrix * aT; vS = aS; vH = aH; vP = position;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D uGrain, uMarks; uniform vec3 uBare, uLine; uniform vec4 uRing; uniform float uBurnt; uniform vec4 uCrack[${CRACKS}]; varying vec3 vT, vP; varying vec4 vS; varying vec2 vH;`)
      .replace('#include <map_fragment>', `
 vec2 mm = vS.xy; float far = length(mm), torn = 0.; vec4 ga = texture2D(uGrain, mm * .006 + .13), gb = texture2D(uGrain, mm * .027), gc = texture2D(uGrain, mm * .11 + .4);
 for (int i = 0; i < ${CRACKS}; i++) { vec4 c = uCrack[i]; float along = dot(mm, c.xy) - c.z, across = abs(dot(mm, vec2(-c.y, c.x)) + (gb.r - .5) * 3.2), gap = along * .055 + .12; if (along > 0. && dot(mm, c.xy) > 0.) { if (across < gap) discard; torn = max(torn, 1. - smoothstep(gap, gap + .7, across)); } }
 float cloud = ga.a * .5 + gb.r * .35 + gc.r * .15, dark = smoothstep(cloud * .86, cloud * .86 + .3, vS.w), pit = uBurnt * smoothstep(.5, .72, gb.a * .5 + gc.r * .5), chalk = 0.;
 vec3 fire = mix(vec3(.21, .058, .032), vec3(.034, .027, .026), smoothstep(.3, .62, ga.r * .6 + gb.a * .4 + vS.w * .16));
 diffuseColor.rgb = mix(uBare * (.93 + .12 * gb.a), fire, dark); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.08, .05, .035), max(pit * .8, torn * .75));
 if (uRing.y > 0. && vH.y > .5) { float d = abs(far - uRing.x); chalk = (1. - smoothstep(.45, .85, d)) * uRing.y * (.45 + .75 * gc.r); }
 if (uLine.y > 0.) { float over = step(uLine.x, vP.y); diffuseColor.rgb *= 1. - .5 * over * uLine.y; chalk = max(chalk, (1. - smoothstep(.00028, .0006, abs(vP.y - uLine.x))) * uLine.y); }
 diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8, .78, .7), chalk);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(mix(.2 + .09 * gb.r, .66 + .16 * gc.r, dark) + .3 * pit + .4 * chalk, .05, 1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = clamp(mix(1., .42, dark) - .5 * pit - chalk, 0., 1.);')
      .replace('#include <normal_fragment_maps>', `{ vec3 g = texture2D(uMarks, mm / ${(2 * R0).toFixed(1)} + .5).rgb; float side = vH.y, amp = side > .5 ? 1. : side < -.5 ? .6 : 0.; g.xy *= amp; g.xy += (gc.gb - .5) * (.03 + .1 * dark + .35 * pit) + (gb.gb - .5) * (.016 + .05 * dark);
 vec2 es = mm / max(far, .001); vec3 T = normalize(vT), No = normal * (side < -.5 ? -1. : 1.), B = normalize(cross(No, T)); vec3 bent = No - dot(g.xy, es) * T - dot(g.xy, vec2(-es.y, es.x)) / vS.z * B; normal = normalize(bent) * (side < -.5 ? -1. : 1.); }`)
      .replace('#include <emissivemap_fragment>', '{ float k = max(0., vH.x - 490.) / 400., low = .72 + .4 * ga.r; totalEmissiveRadiance = vec3(1.75 * k * k, .21 * k * k * k * k, .012 * k * k * k * k) * low * (1. - .3 * dark) + diffuseColor.rgb * chalk * .25; }')
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.rgb = min(gl_FragColor.rgb, vec3(3.2));')
  }
  m.customProgramCacheKey = () => 'raise-sheet'; return { m, u }
}

/** A thathera's open workshop, as the metal sees it: daylight through a wide door, a small window behind, a warm floor, dark posts between. */
export function yard(r: THREE.WebGLRenderer): THREE.Texture {
  const s = new THREE.Scene(), g = new THREE.BoxGeometry(), mats: THREE.Material[] = [], box = (c: string, k: number, p: [number, number, number], z: [number, number, number]) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); mats.push(m.material); m.position.set(...p); m.scale.set(...z); s.add(m) }
  box('#4a3a2e', 0.55, [0, 0, 0], [18, 10, 18]); box('#8a6646', 0.95, [0, -4.8, 0], [17, 0.1, 17]); box('#ffe9cc', 2.1, [-3.4, -4.7, 2.6], [5, 0.1, 4]); box('#fff0da', 6.2, [-8.4, 1.6, 1.2], [0.2, 5.4, 5.6]); box('#241a14', 0.3, [-8.1, 1.6, 0.6], [0.2, 5.6, 0.34]); box('#fff6e8', 2.4, [-1, 4.8, 1.5], [7, 0.1, 5]); box('#241a14', 0.4, [-1, 4.7, 1.4], [7, 0.1, 0.4]); box('#bcd2ff', 3.6, [7.4, 2.2, -5], [2.6, 2.8, 0.2]); box('#ffe8c8', 3.4, [1.6, 0.4, 8.4], [5.6, 4.6, 0.2]); box('#241a14', 0.3, [2.2, 0.4, 8.2], [0.36, 4.8, 0.2]); box('#ffdcae', 1.6, [-5, -1.4, 8.3], [2.2, 3, 0.2])
  const p = new THREE.PMREMGenerator(r), t = p.fromScene(s, 0.012).texture; p.dispose(); g.dispose(); mats.forEach((m) => m.dispose()); return t
}
