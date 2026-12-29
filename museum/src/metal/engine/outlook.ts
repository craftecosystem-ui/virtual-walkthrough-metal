/**
 * Panes that look at the open sky. The bakes gave them one colour, that of the evening; here they follow the hour and the weather.
 * `open`: the pane is thick glass before the sky itself, blurred, with its brightness from the horizon upwards. `tinted`: the evening is the maker's painted glass, to the last point; at another hour or under clouds its glow takes the sky's colour.
 * Panes with the same name that are no windows are not named here: the thin line under the vault of the Sky Bell shows how the room bends, and the punched holes of the Iron Bell shine warm as lamps do.
 */
import * as THREE from 'three'
import { DAY, HOURS, MOON_AT, nightOf } from './hours'
import { GIVE, HEAD, raw, type Uniforms } from './glsl'
import { SKY } from './sky'
import { COVERED, GREY, WEATHER } from './wet'

export type Outlook = 'open' | 'tinted'
const HOLD = { evening: 'tinted' } as const
export const OUTLOOK: Readonly<Record<string, Readonly<Record<string, Outlook>>>> = { 'last-steps': { evening: 'open' }, voice: { 'v-cool': 'open' } /* over the outer doors of both halls */, 'hold-engine': HOLD, 'hold-hand': HOLD, 'hold-quiet': HOLD, 'hold-steam': HOLD, 'hold-water': HOLD }
export const outlookOf = (room: string, skin: string): Outlook | undefined => OUTLOOK[room]?.[skin]

const VS = `${HEAD}in vec3 position;in vec3 normal;uniform mat4 modelMatrix;uniform mat4 viewMatrix;uniform mat4 projectionMatrix;out vec3 vP;out vec3 vN;
void main(){vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*p;}`
/** Old glass scatters: what one sees through it lies between the way one looks and the way the window looks, and never under the horizon, where the glass would need the decks and bells outside. The moon gives its light and no disc, the stars nothing. */
export const PANE_FS = `${HEAD}in vec3 vP;in vec3 vN;out vec4 o;uniform vec3 cameraPosition;uniform float uTime;uniform samplerCube uSky;uniform float uSkyOn;${GIVE}${HOURS}${WEATHER}${GREY}${SKY}${nightOf(false)}${DAY}${COVERED}
void main(){vec3 d=normalize(normalize(vP-cameraPosition)-.45*normalize(vN));d.y=.5*(d.y+sqrt(d.y*d.y+.004));d=normalize(d);
vec3 c=skyAt(d);if(uSkyOn>0.)c=mix(c,textureLod(uSky,d,log2(float(textureSize(uSky,0).x)/24.)).rgb,uSkyOn);
if(uHours.x>0.)c=mix(c,nightAt(d,0.),uHours.x);
if(uHours.y>0.)c=mix(c,min(dayAt(d,0.),vec3(1.)),uHours.y);
if(uCloudy>0.)c=covered(c,d);
o=give(c);}`
export const paneMaterial = (u: Uniforms, sky: Uniforms) => raw(VS, PANE_FS, { uRival: { value: 0 }, ...u, ...sky })

type V3 = readonly [number, number, number]
const mix = (a: number, b: number, k: number) => a + (b - a) * k, smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
/** How bright the evening's sky is where the painted glass is at its full glow: what another sky is measured by. */
const PAINTED = 0.2, FLASH: V3 = [0.6, 0.72, 0.96], UP = 6
/** The glow of a painted pane that looks towards `way` (level; nothing if panes look to all sides), from the same skies as hours.ts and wet.ts, six degrees over the horizon. `own` itself comes back in a clear evening. */
export function glowAt(own: V3, way: readonly [number, number], hours: { x: number; y: number }, cloudy: number, storm: { x: number; z: number }, bolt: { x: number; y: number; z: number; w: number }): V3 {
  if (!(hours.x > 0) && !(hours.y > 0) && !(cloudy > 0)) return own
  const flat = Math.hypot(MOON_AT[0], MOON_AT[2]), up = Math.sin((UP * Math.PI) / 180), level = Math.cos((UP * Math.PI) / 180), to: V3 = [way[0] * level, up, way[1] * level], moon = smooth(-0.6, 1, (way[0] * MOON_AT[0] + way[1] * MOON_AT[2]) / flat), off = (Math.acos(Math.min(1, to[0] * MOON_AT[0] + to[1] * MOON_AT[1] + to[2] * MOON_AT[2])) * 180) / Math.PI
  const fall = Math.exp(-UP / 13), night = (i: number) => [0.0013, 0.0026, 0.0074][i] + ([0.0084, 0.0143, 0.0294][i] + moon * [0.0092, 0.0118, 0.0151][i]) * fall + [0.0092, 0.013, 0.0202][i] * Math.exp(-off / 19), day = (i: number) => mix([0.022, 0.072, 0.24][i], [0.25, 0.36, 0.52][i], fall)
  const s = (0.75 + 0.45 * Math.exp(-UP / 14)) * mix(1, 0.62, storm.x), flash = storm.z > 0 ? storm.z * (0.1 + 1.15 * Math.max(0, to[0] * bolt.x + to[1] * bolt.y + to[2] * bolt.z) ** bolt.w) : 0
  const grey = (i: number) => mix(mix([0.066, 0.058, 0.072][i], [0.0125, 0.0165, 0.025][i], hours.x), [0.19, 0.21, 0.24][i], hours.y) * s + FLASH[i] * flash
  return [0, 1, 2].map((i) => mix(mix(mix(own[i], night(i) / PAINTED, hours.x), day(i) / PAINTED, hours.y), grey(i) / PAINTED, Math.min(1, cloudy))) as unknown as V3
}
/** Where the panes of a mesh look, level, in the world: against their normals, which point into the room. */
export function lookOf(m: THREE.Mesh): [number, number] {
  const n = m.geometry.getAttribute('normal'), v = new THREE.Vector3(), all = new THREE.Vector3(); if (!n) return [0, 0]
  for (let i = 0; i < n.count; i++) all.add(v.fromBufferAttribute(n as THREE.BufferAttribute, i).transformDirection(m.matrixWorld)); all.y = 0; all.divideScalar(-n.count); const l = all.length(); return l < 0.3 ? [0, 0] : [all.x / l, all.z / l]
}
/** Lets the glow of a painted pane follow the sky. Reckoned once a picture for a whole room: no program and no picture more. */
export function follow(m: THREE.Mesh, x: THREE.RawShaderMaterial, u: Uniforms) {
  const g = x.uniforms.uGlow; if (!g) return; const own = (g.value as THREE.Vector3).toArray() as unknown as V3, now = new THREE.Vector3(); let way: [number, number] | null = null
  x.uniforms.uGlow = { get value() { const h = u.uHours.value as THREE.Vector2, w = u.uCloudy.value as number; if (h.x > 0 || h.y > 0 || w > 0) way ??= lookOf(m); return now.set(...glowAt(own, way ?? [0, 0], h, w, u.uStorm.value as THREE.Vector4, u.uBolt.value as THREE.Vector4)) } } as THREE.IUniform
}
