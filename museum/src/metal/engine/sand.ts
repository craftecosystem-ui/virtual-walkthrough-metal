import * as THREE from 'three'
import { SANDS, swings, wideAt, type Sands } from '../world/figures'
import { tell } from './events'
import { GIVE, HEAD, raw, type Uniforms } from './glsl'

const RUNS = 5, N = 128, RIM = 0.03
/** The stroke that was heard last on each plate: which figure the sand runs to, from which, and since when. */
const heard = new Map<string, { to: number; from: number; at: number }>()
const now = () => performance.now() / 1000
/** `still`: for whoever wants less motion the other figure is there at once. */
export function strikeSand(id: string, i: number, still = false, at = now()) { const s = SANDS[id], was = heard.get(id); if (!s?.figures[i] || (was && at - was.at < 0.3)) return false; heard.set(id, { to: i, from: was?.to ?? 0, at: still ? at - RUNS : at }); tell({ k: 'sand', id, i }); return true }

const VS = `${HEAD}in vec3 position;in vec3 normal;uniform mat4 modelMatrix;uniform mat4 viewMatrix;uniform mat4 projectionMatrix;out vec3 vP;out vec3 vW;out vec3 vN;void main(){vP=position;vN=normal;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`
const FS = `${HEAD}in vec3 vP;in vec3 vW;out vec4 o;uniform vec3 cameraPosition;uniform sampler2D uSwing;uniform vec4 uRun;uniform vec2 uForm;${GIVE}
float hash(vec2 p){vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float lies(float w,float t){float s=mix(1.4,.17,t);return exp(-w*w/(s*s))*mix(.42,1.,t);}
void main(){vec2 p=vP.xz/uForm.x,q=vec2(p.x,p.y/uForm.y);float r=(1.+uForm.y*uForm.y)/(2.*uForm.y),in_=(r-length(vec2(p.x,abs(p.y)+r-uForm.y)))*uForm.x,px=max(length(fwidth(vP.xz)),1e-4);
vec2 w=texture(uSwing,q*.5+.5).rg;float a=uRun.x<.5?w.x:w.y,b=uRun.y<.5?w.x:w.y,t=uRun.z;
float d=mix(lies(b,1.-smoothstep(0.,.35,t)),lies(a,smoothstep(.15,1.,t)),smoothstep(.1,.45,t));d*=smoothstep(${(RIM + 0.02).toFixed(3)},${(RIM + 0.07).toFixed(3)},in_);
vec2 g=vP.xz/.011;float hop=uRun.w*min(abs(a),1.);vec2 c=floor(g+hop*vec2(sin(vP.z*31.+t*60.),cos(vP.x*37.+t*53.))*3.);float grain=step(hash(c),d*1.05),far=smoothstep(.006,.02,px),sand=mix(grain,d,far),tone=mix(.72+.5*hash(c+7.),.97,far);
vec3 v=normalize(cameraPosition-vW);float f=pow(1.-max(v.y,0.),4.),pool=.55+.45*exp(-dot(p,p)*1.2);
vec3 plate=vec3(.062,.036,.020)*(1.+.10*sin(in_*420.)*(1.-smoothstep(.002,.006,px)))+vec3(.20,.125,.07)*f,line=vec3(.42,.27,.11);
vec3 k=mix(plate,vec3(.47,.37,.235)*tone,sand*.94);k=mix(line,k,smoothstep(${RIM.toFixed(3)}-px,${RIM.toFixed(3)}+px,in_));o=give(k*pool*.62);}`
const POST = `${HEAD}in vec3 vP;in vec3 vW;in vec3 vN;out vec4 o;uniform vec3 cameraPosition;${GIVE}
void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vW),l=normalize(vec3(.3,.9,.25)),h=normalize(l+v);vec3 c=vec3(.40,.24,.11)*(.12+.5*max(dot(n,l),0.)+1.6*pow(max(dot(n,h),0.),38.)+.25*pow(1.-max(dot(n,v),0.),3.));o=give(c);}`

/** The plate with its sand, flat on the floor, and its strikers. */
export function sandOf(id: string, u: Uniforms): THREE.Group | null {
  const s = SANDS[id]; if (!s) return null
  const g = new THREE.Group(); g.name = `sand ${id}`; g.position.set(s.at[0], s.y, s.at[1]); g.rotation.y = Math.PI / 2 - (s.way * Math.PI) / 180
  const w = swings(s, N), half = Uint16Array.from(w, (v) => THREE.DataUtils.toHalfFloat(v)), t = new THREE.DataTexture(half, N, N, THREE.RGFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true
  const run = new THREE.Vector4(0, 0, 1, 0), m = new THREE.Mesh(plateOf(s), raw(VS, FS, { ...u, uSwing: { value: t }, uRun: { value: run }, uForm: { value: new THREE.Vector2(s.half, s.b) } }, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }))
  m.name = 'sand'; m.onBeforeRender = () => { const h = heard.get(id); if (!h) return; const a = Math.min(1, (now() - h.at) / RUNS); run.set(h.to, h.from, a, a < 1 ? Math.exp(-a * 2) : 0) }
  const post = new THREE.LatheGeometry([[0, 0], [0.11, 0], [0.11, 0.02], [0.035, 0.05], [0.028, 0.5], [0.05, 0.52], [0.13, 0.56], [0.125, 0.6], [0.1, 0.68], [0.06, 0.73], [0, 0.745]].map(([x, y]) => new THREE.Vector2(x, y)), 28), skin = raw(VS, POST, { ...u })
  g.add(m, ...s.strikers.map(([x, z], i) => { const p = new THREE.Mesh(post, skin); p.position.set(x * s.half, 0, z * s.half); p.name = `striker ${i}`; return p })); return g
}
function plateOf(s: Sands) {
  const n = 64, at: number[] = [], ix: number[] = []; for (let k = 0; k <= n; k++) { const x = -Math.cos((k / n) * Math.PI), z = wideAt(s.b, x) * s.half; at.push(x * s.half, 0.006, -z, x * s.half, 0.006, z); if (k) { const i = k * 2; ix.push(i - 2, i - 1, i, i - 1, i + 1, i) } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(at.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(ix); return g
}
