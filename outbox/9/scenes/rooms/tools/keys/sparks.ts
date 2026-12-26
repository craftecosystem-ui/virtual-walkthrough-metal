import { Box3, BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Sphere, Vector3 } from 'three'

/** `during` (period in seconds, from, to in parts of it): these fly only then, as with the pour of a ladle; without it always. */
export interface Sparks { name?: string; at: number[]; wide: number; count: number; up: number; spread: number; fall: number; life: number; size: number; during?: number[] }
/** All sparks of a room in one instanced shape, laid out once; afterwards only the time changes. */
export function sparksOf(list: Sparks[]) {
  const n = list.reduce((a, s) => a + s.count, 0), from = new Float32Array(n * 3), go = new Float32Array(n * 4), born = new Float32Array(n * 3), when = new Float32Array(n * 3), box = new Box3(), v = new Vector3(); let seed = 7, i = 0
  const dice = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (const s of list) {
    for (let k = 0; k < s.count; k++, i++) {
      const a = dice() * 6.2832, r = Math.sqrt(dice()); from.set([s.at[0] + Math.cos(a) * r * s.wide, s.at[1], s.at[2] + Math.sin(a) * r * s.wide], i * 3)
      const b = dice() * 6.2832, w = s.spread * dice(); go.set([Math.cos(b) * w, s.up * (0.6 + 0.8 * dice()), Math.sin(b) * w, s.fall], i * 4); born.set([dice(), s.life * (0.6 + 0.8 * dice()), s.size * (0.6 + 0.8 * dice())], i * 3); when.set(s.during ?? [1, -1, 2], i * 3)
    }
    const t = s.life * 1.4, side = s.wide + s.spread * t + 0.2, high = s.fall > 0 ? Math.min(s.up * 1.4 * t, (s.up * 1.4) ** 2 / (2 * s.fall)) : s.up * 1.4 * t + (Math.abs(s.fall) * t * t) / 2, deep = Math.max(0, (s.fall * t * t) / 2 - s.up * 0.6 * t)
    box.expandByPoint(v.set(s.at[0] - side, s.at[1] - deep - 0.2, s.at[2] - side)); box.expandByPoint(v.set(s.at[0] + side, s.at[1] + high + 0.2, s.at[2] + side))
  }
  const g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3])
  g.setAttribute('from', new InstancedBufferAttribute(from, 3)); g.setAttribute('go', new InstancedBufferAttribute(go, 4)); g.setAttribute('born', new InstancedBufferAttribute(born, 3)); g.setAttribute('when', new InstancedBufferAttribute(when, 3)); g.instanceCount = n; g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new Sphere()); return g
}
/** GLSL 3. The one who draws puts `precision` in front, and before the second one a `vec4 give(vec3 light)` of its own. Added to the picture, without depth. */
export const SPARKS_VS = `in vec3 position;in vec3 from;in vec4 go;in vec3 born;in vec3 when;uniform mat4 modelMatrix;uniform mat4 viewMatrix;uniform mat4 projectionMatrix;uniform float uTime;out vec2 at;out float heat;
void main(){float t=fract(uTime/born.y+born.x),s=t*born.y,b=fract((uTime-s)/when.x);vec3 p=from+go.xyz*s;p.y-=.5*go.w*s*s;p.xz+=.06*s*vec2(sin(s*5.+born.x*40.),cos(s*4.+born.x*60.));vec3 v=go.xyz-vec3(0.,go.w*s,0.);mat4 m=viewMatrix*modelMatrix;vec4 a=m*vec4(p,1.);vec2 d=normalize((m*vec4(v,0.)).xy+1e-5);float w=max(born.z,-a.z*.0011);a.xy+=d*position.y*(w+.012*length(v))+vec2(-d.y,d.x)*position.x*w;at=position.xy;heat=(1.-t)*(1.-t)*(born.z/w);gl_Position=b<when.y||b>when.z?vec4(0.,0.,2.,1.):projectionMatrix*a;}`
export const SPARKS_FS = `in vec2 at;in float heat;out vec4 o;
void main(){float k=(1.-smoothstep(0.,1.,length(at)))*heat;o=give(mix(vec3(1.,.22,.03),vec3(1.,.74,.36),heat)*9.*k);}`
