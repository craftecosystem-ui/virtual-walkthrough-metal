/** The founders' marks as they stand in the world: a sign on a floor or a wall that glows a little, and brightens as one comes near. It is light and no lamp: nothing round it gets brighter. */
import * as THREE from 'three'
import { closed, offered } from '../sutradhar/shown'
import { MARKS, REACH } from '../world/marks'
import type { Slot } from '../world/plan'
import type { Engine } from './engine'
import { tell } from './events'
import { HEAD } from './glsl'
import { get } from './state'

const MAX = 6, SIGHT = 45, HALF = 0.52
const VS = `${HEAD}in vec3 position;in vec4 aA;in vec3 aN;in vec3 aUp;in vec2 aB;uniform mat4 viewMatrix;uniform mat4 projectionMatrix;out vec2 vU;flat out int vI;out float vG;
void main(){vU=position.xy*1.6;vI=int(aA.w+.5);vG=aB.y;if(aB.y<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
vec4 v=viewMatrix*vec4(aA.xyz+(cross(aUp,aN)*position.x+aUp*position.y)*${HALF}*aB.x,1.);float l=length(v.xyz);v.xyz*=1.-min(.2,.06+.015*l)/max(l,.3); // a little nearer the eye, along the line of sight, as the ring on the floor is: it never sinks into uneven metal
gl_Position=projectionMatrix*v;}`
const FS = `${HEAD}in vec2 vU;flat in int vI;in float vG;out vec4 o;uniform vec4 uSeg[${MARKS.length * MAX}];uniform float uTime;uniform float uExpo;
float seg(vec2 p,vec2 a,vec2 b){p-=a;b-=a;return length(p-b*clamp(dot(p,b)/max(dot(b,b),1e-6),0.,1.));}
void main(){float r=length(vU);if(r>1.6)discard;float d=9.;for(int k=0;k<${MAX};k++){vec4 s=uSeg[vI*${MAX}+k]*.62;if(s.x>50.)break;d=min(d,seg(vU,s.xy,s.zw));}
float w=fwidth(vU.x)+.004,cut=1.-smoothstep(.055-w,.055+w,d),ring=1.-smoothstep(.03-w,.03+w,abs(r-.86)),halo=exp(-d*7.)*.35+exp(-abs(r-.86)*9.)*.18,fade=1.-smoothstep(.9,1.6,r),pulse=.82+.18*sin(uTime*1.7+float(vI));
o=vec4(vec3(1.,.66,.24)*(cut*1.5+ring*.9+halo*fade)*pulse*vG*.42/uExpo,0.);}`

export class Marks {
  private taken = new Set<string>()
  private mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.RawShaderMaterial>
  private b: THREE.InstancedBufferAttribute
  private going = new Map<number, number>()
  private expo = { value: 1 }
  constructor(private e: Engine) {
    const g = new THREE.InstancedBufferGeometry(), own = (l: number[], n: number) => new THREE.InstancedBufferAttribute(new Float32Array(l), n); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3])
    g.setAttribute('aA', own(MARKS.flatMap((m, i) => [...m.at, i]), 4)); g.setAttribute('aN', own(MARKS.flatMap((m) => m.n), 3)); g.setAttribute('aUp', own(MARKS.flatMap((m) => m.up), 3)); this.b = own(MARKS.flatMap(() => [0, 0]), 2); this.b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aB', this.b); g.instanceCount = MARKS.length
    const seg = MARKS.flatMap((m) => Array.from({ length: MAX }, (_, k) => (m.lines[k] ? new THREE.Vector4(...(m.lines[k] as [number, number, number, number])) : new THREE.Vector4(99, 99, 99, 99))))
    this.mesh = new THREE.Mesh(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: FS, uniforms: { uTime: e.u.uTime, uSeg: { value: seg }, uExpo: this.expo }, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, depthWrite: false, side: THREE.DoubleSide }))
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 18; this.mesh.name = 'marks'; e.scene.add(this.mesh)
  }
  /** Those found before; they are gone from the world. */
  set found(ids: readonly string[]) { this.taken = new Set(ids) }
  /** How near the nearest one still hidden on this storey is, for the hint; Infinity when there is none. */
  near = Infinity
  update(dt: number, sees: readonly string[]) {
    const { e } = this, s = get(), walking = s.phase === 'walk' && !e.film.playing && !e.flight, p = e.visitor.pos, eye = e.camera.position; this.near = Infinity
    this.mesh.visible = (s.phase === 'walk' || s.phase === 'inspect') && offered('passport'); if (!this.mesh.visible) return
    this.expo.value = Math.max(0.05, e.expo)
    MARKS.forEach((m, i) => {
      const out = this.going.get(i)
      if (out !== undefined) { const k = out + dt / 0.9; if (k >= 1 || s.still) { this.going.delete(i); this.b.setXY(i, 0, 0) } else { this.going.set(i, k); this.b.setXY(i, 1 + k * 1.2, 4 * (1 - k) ** 2) } return }
      const d = Math.hypot(eye.x - m.at[0], eye.y - m.at[1], eye.z - m.at[2])
      if (this.taken.has(m.id) || d > SIGHT || !sees.includes(m.zone) || closed(m.zone) || !e.house.ready({ room: m.room } as Slot)) { this.b.setXY(i, 0, 0); return }
      this.b.setXY(i, 1, 0.25 + 0.95 * Math.min(1, Math.max(0, (16 - d) / 13)))
      const up = m.at[1] - p.y, off = Math.hypot(p.x - m.at[0], p.z - m.at[2]); if (!walking || s.zone !== m.zone || up < -1 || up > 2.4) return // not through a wall, nor from another storey
      this.near = Math.min(this.near, off)
      if (off < (m.reach ?? REACH)) { this.taken.add(m.id); this.going.set(i, 0); tell({ k: 'mark', id: m.id }) }
    })
    this.b.needsUpdate = true
  }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose() }
}
