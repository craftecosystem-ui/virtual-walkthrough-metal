import * as THREE from 'three'
import type { Beam } from './beams'
import { GIVE, HEAD, raw, type Uniforms } from './glsl'
import { LAYER } from './polish'

/** What a floor must know of its wide lamps: where they hang and how wide they are, where they shine, how fast they grow dim to the side, and what a point of them sends out straight ahead, times the area it stands for. */
export function panesOf(beams: readonly Beam[], points: number): Uniforms {
  const V = THREE.Vector3, at: THREE.Vector4[] = [], to: THREE.Vector4[] = [], along: THREE.Vector4[] = [], tone: THREE.Vector4[] = []
  for (const b of beams) {
    if (!b.size) throw new Error('a lamp without a size has no shape to be mirrored')
    const [l, w] = b.size, c = new V(...b.at), d = new V(...b.to).sub(c).normalize(), u = b.axis ? new V(...b.axis).normalize() : new V().crossVectors(Math.abs(d.y) > 0.99 ? new V(1, 0, 0) : new V(0, 1, 0), d).normalize(), wide = b.spread ?? 180, h = (Math.min(wide, 178) * Math.PI) / 360
    at.push(new THREE.Vector4(...b.at, (l * w) / points)); to.push(new THREE.Vector4(d.x, d.y, d.z, Math.tan(h))); along.push(new THREE.Vector4(u.x * l, u.y * l, u.z * l, wide >= 179 ? 0 : 1 / (Math.tan(h) - h))); tone.push(new THREE.Vector4(...b.power.map((p) => p / (4 * points)) as [number, number, number], 0))
  }
  return { uPaneAt: { value: at }, uPaneTo: { value: to }, uPaneAlong: { value: along }, uPaneTone: { value: tone } }
}
/** Their gleam on a floor that is no metal, with `f0` as its mirror straight from above. A mirrored picture cannot give it: so bright a lamp shines most of all through the wide edge of a rough floor's gleam, and often from above the picture. */
export const PANED = `
uniform vec4 uPaneAt[PANES];uniform vec4 uPaneTo[PANES];uniform vec4 uPaneAlong[PANES];uniform vec4 uPaneTone[PANES];uniform highp sampler2DArray uPaneSeen;uniform vec3 uPaneOn;
vec3 paned(vec3 p,vec3 n,vec3 v,float nv,float rough,float f0){vec3 sum=vec3(0.);float a4=rough*rough*rough*rough;
  vec2 at=(p.xz-uPaneOn.xy)*uPaneOn.z+.5;vec4 seen=vec4(0.);
  for(int i=0;i<PANES;i++){if((i&3)==0)seen=textureLod(uPaneSeen,vec3(at,float(i>>2)),0.);float here=seen[i&3];if(here<.01)continue;for(int k=0;k<POINTS;k++){vec3 d=uPaneAt[i].xyz+uPaneAlong[i].xyz*((float(k)+.5)/float(POINTS)-.5)-p;float q=max(dot(d,d),.04);d/=sqrt(q);float c=-dot(d,uPaneTo[i].xyz),nl=dot(n,d);if(c<=.01||nl<=0.)continue;
    float f=uPaneAlong[i].w>0.?(uPaneTo[i].w-sqrt(max(0.,1.-c*c))/c)*uPaneAlong[i].w:1.;if(f<=0.)continue;
    vec3 h=normalize(d+v);float a=min(a4+.12*uPaneAt[i].w/q,1.),nh=dot(n,h),e=nh*nh*(a-1.)+1.,s=1./((nl+sqrt(a+(1.-a)*nl*nl))*(nv+sqrt(a+(1.-a)*nv*nv)));
    sum+=uPaneTone[i].rgb*(here*f*c*nl*s*a/(3.14159*e*e*q)*(f0+(1.-f0)*pow(1.-clamp(dot(v,h),0.,1.),5.)));}}
  return sum;}
`
/** What of each lamp a place on the floor sees, from the packer's file: a sheet for every four lamps. Without a file nothing stands in the way. */
export function paneSeen(lamps: number, seen: Uint8Array | null, [x, z, r]: readonly [number, number, number]): Uniforms {
  const n = seen ? Math.round(Math.sqrt(seen.length / lamps)) : 1, deep = Math.ceil(lamps / 4), all = new Uint8Array(n * n * 4 * deep).fill(255); if (seen && n * n * lamps !== seen.length) throw new Error('the table of the wide lamps belongs to another list')
  if (seen) for (let k = 0; k < lamps; k++) for (let i = 0; i < n * n; i++) all[((k >> 2) * n * n + i) * 4 + (k & 3)] = seen[k * n * n + i]
  const t = new THREE.DataArrayTexture(all, n, n, deep); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return { uPaneSeen: { value: t }, uPaneOn: { value: new THREE.Vector3(x, z, 1 / (2 * r)) } }
}
const VS = `${HEAD}in vec3 position;in vec3 aTo;in vec3 aTone;in vec2 aFall;uniform mat4 modelMatrix;uniform mat4 viewMatrix;uniform mat4 projectionMatrix;out vec3 vP;out vec3 vTo;out vec3 vTone;out vec2 vFall;
void main(){vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;vTo=mat3(modelMatrix)*aTo;vTone=aTone;vFall=aFall;gl_Position=projectionMatrix*viewMatrix*p;}`
const FS = `${HEAD}${GIVE}in vec3 vP;in vec3 vTo;in vec3 vTone;in vec2 vFall;uniform vec3 cameraPosition;out vec4 o;
void main(){float t=dot(normalize(cameraPosition-vP),normalize(vTo));if(t<=0.)discard;float f=vFall.y>0.?max(0.,(vFall.x-sqrt(max(0.,1.-t*t))/t)*vFall.y):1.;if(f<=0.)discard;o=give(vTone*f);}`
/** Lamps that are large enough to be seen as shapes in a small mirrored picture; a point of light would only flicker there. */
export const wideOf = (beams: readonly Beam[]) => beams.filter((b) => !!b.size && b.size[0] * b.size[1] > 0.012)
/** For a small chip the same lamps stand as bright shapes in the floor's mirrored picture and nowhere else. That costs next to nothing, and brings a part of their gleam. */
export function panesShown(beams: readonly Beam[], u: Uniforms) {
  const at: number[] = [], to: number[] = [], tone: number[] = [], fall: number[] = [], index: number[] = [], V = THREE.Vector3, g = new THREE.BufferGeometry(), put = (k: string, a: number[], n: number) => g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), n)), all = panesOf(beams, 1)
  beams.forEach((b, i) => {
    const [l, w] = b.size!, c = new V(...b.at), [f, s] = [all.uPaneTo.value[i], all.uPaneAlong.value[i]] as THREE.Vector4[], d = new V(f.x, f.y, f.z), u = new V(s.x, s.y, s.z).normalize(), v = new V().crossVectors(d, u).normalize(), n = at.length / 3
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { at.push(...c.clone().addScaledVector(u, (x * l) / 2).addScaledVector(v, (y * w) / 2).addScaledVector(d, 0.01).toArray()); to.push(...d.toArray()); tone.push(...b.power.map((p) => p / (4 * l * w))); fall.push(f.w, s.w) }
    index.push(n, n + 1, n + 2, n, n + 2, n + 3)
  })
  put('position', at, 3); put('aTo', to, 3); put('aTone', tone, 3); put('aFall', fall, 2); g.setIndex(index)
  const m = new THREE.Mesh(g, raw(VS, FS, { uExpo: u.uExpo }, { side: THREE.DoubleSide })); m.name = 'panes'; m.layers.set(LAYER); m.frustumCulled = false; return m
}
