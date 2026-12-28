/** Drives rain and storm. The lines they add to the programs of the sky, the air and the rooms are in wet.ts, each behind a gate that is shut in clear weather. Nothing is built until rain is asked for. */
import * as THREE from 'three'
import { MOON_AT } from './hours'
import { topOf, type Top } from './top'
import { Rain } from './rain'
import { Storm } from './storm'
import type { Hour, Tier } from './state'
import { raw, type Uniforms } from './glsl'

export const weatherUniforms = (): Uniforms => ({ uRain: { value: 0 }, uCloudy: { value: 0 }, uStorm: { value: new THREE.Vector4() }, uBolt: { value: new THREE.Vector4(0, 1, 0, 8) }, uDrop: { value: new THREE.Vector3() }, uMapR: { value: null }, uShR: { value: new THREE.Matrix4() } })
/** What the air, the falling drops and the clouds get at each hour, before the picture's own curve. By night the ground is as bright as ever: only the sky is dark. */
const DROP: Record<Hour, [number, number, number]> = { gold: [0.3, 0.255, 0.27], night: [0.05, 0.064, 0.092], day: [0.62, 0.68, 0.74] }

export class Weather {
  private rain: Rain | null = null
  private storm: Storm | null = null
  private top: Top | null = null
  private struck = false
  constructor(private scene: THREE.Scene, private gl: THREE.WebGLRenderer, private u: Uniforms, private tier: Tier) {}
  /** How hard it rains now, how much of that is storm, and the gust: for the ear. */
  get now() { const s = this.u.uStorm.value as THREE.Vector4; return { rain: this.u.uRain.value as number, storm: s.x, gust: s.y } }
  /** Whether nothing of the weather is still on its way. */
  settled(rain: boolean, storm: boolean) { return !this.rain ? !rain : rain ? this.rain.whole && (this.rain.storm >= 1) === storm : (this.u.uCloudy.value as number) === 0 }
  step(dt: number, o: { rain: boolean; storm: boolean; hour: Hour; eye: THREE.Vector3; open: boolean; still: boolean }) {
    if (!this.rain) { if (!o.rain) return; this.build() }
    ;(this.u.uDrop.value as THREE.Vector3).set(...DROP[o.hour])
    this.rain!.update(o.still ? dt * 0.5 : dt, o.rain, o.storm, o.eye, o.open, false)
    this.storm!.dim = o.hour === 'night' ? 0.55 : 1; const f = this.storm!.update(dt, this.rain!.storm, o.still, Math.atan2(MOON_AT[0], -MOON_AT[2])), s = this.u.uStorm.value as THREE.Vector4
    if (f) { s.z = (f.straight + f.sky) * (o.hour === 'day' ? 0.8 : 0.5); this.struck = true } else if (this.struck) { s.z = 0; this.struck = false }
  }
  private build() {
    this.rain = new Rain(this.scene, this.u, raw, this.tier); this.storm = new Storm(this.scene, this.u, raw); this.top = topOf(this.gl, this.tier === 'low' ? 1024 : 2048); this.u.uMapR.value = this.top.depth; (this.u.uShR.value as THREE.Matrix4).copy(this.top.from)
  }
  /** For a picture: one flash kept at its brightest until `hush`. */
  hold(yaw: number) { this.storm?.hold(yaw) }
  hush() { this.storm?.hush() }
  dispose() { this.rain?.dispose(); this.storm?.dispose(); this.top?.dispose() }
}
