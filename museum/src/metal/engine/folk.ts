import * as THREE from 'three'
import { steps, type Crowd, type Feet } from '../world/crowd'
import { HEAD, raw } from './glsl'
import { setting } from '../sutradhar/lines'

/** The list of rooms, with the people who stand in them only if the museum wants them (Sutradhar, Rooms, off as built): of a room that names none nothing is fetched. */
export const peopled = <R extends { crowd?: Crowd }>(rooms: Readonly<Record<string, R>>, on = setting('rooms', 'figures')): Record<string, R> => Object.fromEntries(Object.entries(rooms).map(([id, r]) => [id, on || !r.crowd ? r : { ...r, crowd: undefined }]))

const FEET_VS = `${HEAD}in vec3 position;in vec4 stand;in float tall;uniform mat4 modelMatrix;uniform mat4 viewMatrix;uniform mat4 projectionMatrix;uniform vec3 cameraPosition;uniform vec4 uFeet;uniform vec2 uFade;out vec2 q;out float k;
void main(){q=position.xz;float s=sin(stand.w),c=cos(stand.w);vec2 p=position.xz*uFeet.xy*tall;vec4 w=modelMatrix*vec4(stand.x+c*p.x+s*p.y,stand.y+uFeet.w,stand.z-s*p.x+c*p.y,1.);k=uFeet.z*smoothstep(uFade.x,uFade.y,distance(stand.xz,cameraPosition.xz));gl_Position=projectionMatrix*viewMatrix*w;}`
const FEET_FS = `${HEAD}in vec2 q;in float k;out vec4 o;void main(){float d=clamp(1.-dot(q,q),0.,1.);o=vec4(0.,0.,0.,k*d*d);}`

interface Copies { mesh: THREE.Mesh<THREE.InstancedBufferGeometry>; at: THREE.InstancedBufferAttribute; lit: THREE.InstancedBufferAttribute; who: string; step: number }
/** People who stand still. Each figure is one shape, drawn for all its places together. Who comes close to one sees it dissolve: nobody walks through a person. */
export class Folk {
  readonly root = new THREE.Group()
  private copies: Copies[] = []
  private was: number[] = []
  private word = ''
  private ball = new THREE.Sphere(new THREE.Vector3(), 1.1)
  private crowd: Crowd
  private feet: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.Material> | null = null
  constructor(scene: THREE.Object3D, crowd: Crowd, stuff: THREE.Material, named: (m: THREE.Mesh) => string) {
    this.crowd = crowd; this.root.name = 'folk'; scene.updateMatrixWorld(true)
    scene.traverse((n) => {
      const m = n as THREE.Mesh; if (!m.isMesh) return; const [who, list] = named(m).split('@'), step = crowd.lists.indexOf(list), most = crowd.people.filter((p) => p.who === who).length; if (step < 0 || !most) return
      const g = new THREE.InstancedBufferGeometry(); for (const k of Object.keys(m.geometry.attributes)) g.setAttribute(k, m.geometry.getAttribute(k)); g.setIndex(m.geometry.getIndex()); g.instanceCount = 0
      const own = () => new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage), at = own(), lit = own(); g.setAttribute('stand', at); g.setAttribute('lit', lit)
      const x = new THREE.Mesh(g, stuff); x.name = `folk ${who}@${list}`; x.frustumCulled = false; x.matrixAutoUpdate = false; x.matrix.copy(m.matrixWorld); x.renderOrder = 2; this.root.add(x); this.copies.push({ mesh: x, at, lit, who, step })
    })
    const most = crowd.people.filter((p) => p.shade).length; if (crowd.shade && most) this.root.add((this.feet = this.under(crowd.shade, most)))
  }
  private under({ size, dark, lift }: Feet, most: number) {
    const g = new THREE.InstancedBufferGeometry(), own = (n: number) => new THREE.InstancedBufferAttribute(new Float32Array(most * n), n).setUsage(THREE.DynamicDrawUsage)
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('stand', own(4)); g.setAttribute('tall', own(1)); g.instanceCount = 0
    const stuff = raw(FEET_VS, FEET_FS, { uFeet: { value: new THREE.Vector4(size[0] / 2, size[1] / 2, dark, lift) }, uFade: { value: new THREE.Vector2(...this.crowd.fade) } }, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneMinusSrcAlphaFactor })
    const m = new THREE.Mesh(g, stuff); m.name = 'folk feet'; m.frustumCulled = false; m.renderOrder = 9; return m
  }
  step(eye: THREE.Vector3, far: number, view: THREE.Frustum) {
    const { people, metres, fade } = this.crowd, now = steps(people, metres, fade[0], eye, far, this.was, (p) => { this.ball.center.set(p.at[0], p.at[1] + 0.9, p.at[2]); return view.intersectsSphere(this.ball) }), word = now.join()
    if (word === this.word) return
    this.word = word; now.forEach((k, i) => { if (k >= 0) this.was[i] = k })
    for (const c of this.copies) {
      let n = 0
      people.forEach((p, i) => { if (p.who !== c.who || now[i] !== c.step) return; c.at.setXYZW(n, ...p.at, Math.PI - (p.look * Math.PI) / 180); c.lit.setXYZW(n, ...p.lit, p.size); n++ })
      c.mesh.geometry.instanceCount = n; c.mesh.visible = n > 0; c.at.needsUpdate = c.lit.needsUpdate = true
    }
    if (!this.feet) return
    const g = this.feet.geometry, at = g.getAttribute('stand') as THREE.InstancedBufferAttribute, tall = g.getAttribute('tall') as THREE.InstancedBufferAttribute; let n = 0
    people.forEach((p, i) => { if (!p.shade || now[i] < 0) return; at.setXYZW(n, ...p.at, Math.PI - (p.look * Math.PI) / 180); tall.setX(n++, p.size) }); g.instanceCount = n; this.feet.visible = n > 0; at.needsUpdate = tall.needsUpdate = true
  }
  dispose() { this.root.removeFromParent(); for (const c of this.copies) c.mesh.geometry.dispose(); if (this.copies[0]) (this.copies[0].mesh.material as THREE.Material).dispose(); this.copies = []; this.feet?.geometry.dispose(); this.feet?.material.dispose(); this.feet = null }
}
