import * as THREE from 'three'
import type { Engine } from '../engine/engine'
import { get } from '../engine/state'
import { groundY, parted, zoneAt } from '../world/plan'
import { setting } from '../sutradhar/lines'
import { LIVE } from './protocol'
import type { Peer } from './session'

export const OWN_LAYER = 1
const VS = `precision highp float;uniform mat4 viewMatrix,projectionMatrix;in vec3 position;in vec4 at;in vec4 look;out vec2 q;out vec3 c;out float flat_;
void main(){float floor_=step(3.5,float(gl_VertexID));flat_=floor_;q=position.xy;c=look.rgb;vec4 p;
if(floor_>.5)p=viewMatrix*vec4(at.x+q.x*1.1*look.a,at.w+.02,at.z+q.y*1.1*look.a,1.);else{p=viewMatrix*vec4(at.xyz,1.);p.xy+=q*.62*look.a;}gl_Position=projectionMatrix*p;}`
const FS = `precision highp float;in vec2 q;in vec3 c;in float flat_;out vec4 o;void main(){float d=dot(q,q);if(d>1.)discard;float e=1.-d;float l=flat_>.5?.05*e*e:.055*e*e*e+.32*exp(-d*60.)+.8*(1.-smoothstep(.001,.009,d));vec3 g=mix(c,vec3(1.,.93,.82),flat_>.5?0.:(1.-smoothstep(.0,.012,d))*.4)*l;o=vec4(g/(1.+max(g.r,max(g.g,g.b))),1.);}`

export class Lights {
  private mesh: THREE.Mesh
  private g = new THREE.InstancedBufferGeometry()
  private at = new THREE.InstancedBufferAttribute(new Float32Array(LIVE.most * 4), 4)
  private look = new THREE.InstancedBufferAttribute(new Float32Array(LIVE.most * 4), 4)
  private seen = new Map<string, { x: number; y: number; z: number; k: number }>()
  private last = 0
  constructor(private e: Engine, private peers: () => Iterable<Peer>) {
    const quad = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]
    this.g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...quad, ...quad]), 3)); this.g.setIndex([0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6]); this.g.setAttribute('at', this.at); this.g.setAttribute('look', this.look); this.g.instanceCount = 0
    this.mesh = new THREE.Mesh(this.g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor }))
    this.mesh.name = 'visitors'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; this.mesh.layers.set(OWN_LAYER); this.mesh.onBeforeRender = () => this.step()
    e.camera.layers.enable(OWN_LAYER); e.scene.add(this.mesh)
  }
  private step() {
    const now = performance.now(), dt = Math.min(0.1, (now - this.last) / 1000); if (dt < 0.002) return
    this.last = now; const eye = this.e.camera.position, zone = get().zone, sees = this.e.sees(zone), still = get().still, here = new Set<string>(), most = setting('visitors', 'liveMost'); let n = 0
    for (const p of [...this.peers()].filter((q) => q.placed).sort((a, b) => Number(b.docent) - Number(a.docent) || Math.hypot(a.x - eye.x, a.z - eye.z) - Math.hypot(b.x - eye.x, b.z - eye.z))) {
      if (n >= most) break
      here.add(p.id); let s = this.seen.get(p.id); if (!s) this.seen.set(p.id, (s = { x: p.x, y: p.y, z: p.z, k: 0 }))
      const far = Math.hypot(p.x - s.x, p.z - s.z) > 9 || parted(p, s); s.y = p.y; if (far) { s.x = p.x; s.z = p.z; s.k = 0 }
      const g = 1 - Math.exp(-dt * 5); s.x += (p.x - s.x) * g; s.z += (p.z - s.z) * g
      const y = groundY(s.x, s.z, s.y), z = zoneAt(s.x, s.z, y), d = Math.hypot(s.x - eye.x, s.z - eye.z); s.k = Math.min(1, s.k + dt * 1.2)
      if (!Number.isFinite(y) || !sees.includes(z) || d > 90) continue
      let a = 0; for (const c of p.id) a = (a * 31 + c.charCodeAt(0)) % 997
      const breath = still ? 1 : 1 + 0.08 * Math.sin(now * 0.0016 + a), close = THREE.MathUtils.smoothstep(d, 1.1, 3), k = s.k * breath * close * (p.docent ? 1.5 : 1), col = p.docent ? [1, 0.55, 0.18] : [[1, 0.74, 0.44], [0.95, 0.8, 0.62], [1, 0.66, 0.4]][a % 3]
      this.at.setXYZW(n, s.x, y + (p.docent ? 1.55 : 1.25) + (still ? 0 : 0.03 * Math.sin(now * 0.0011 + a * 2)), s.z, y); this.look.setXYZW(n, col[0] * k, col[1] * k, col[2] * k, p.docent ? 1.45 : 1); n++
    }
    for (const id of this.seen.keys()) if (!here.has(id)) this.seen.delete(id)
    this.g.instanceCount = n; this.at.needsUpdate = this.look.needsUpdate = true
  }
  dispose() { this.e.scene.remove(this.mesh); this.g.dispose(); (this.mesh.material as THREE.Material).dispose() }
}
