import * as THREE from 'three'
import { HIGH, RUNS, SANDS, STRIKERS, swings, wideAt, type Sands } from '../world/figures'
import { tell } from './events'
import { GIVE, HEAD, raw, type Uniforms } from './glsl'
import { LOOK } from './metal'

const N = 128, RIM = 0.045
/** The stroke that was heard last on each plate: which figure the sand runs to, from which, and since when. */
const heard = new Map<string, { to: number; from: number; at: number }>()
const now = () => performance.now() / 1000
/** `still`: for whoever wants less motion the other figure is there at once. */
export function strikeSand(id: string, i: number, still = false, at = now()) { const s = SANDS[id], was = heard.get(id); if (!s?.figures[i] || (was && at - was.at < 0.3)) return false; heard.set(id, { to: i, from: was?.to ?? 0, at: still ? at - RUNS : at }); tell({ k: 'sand', id, i, ...(still && { still }) }); return true }

const VS = `${HEAD}in vec3 position;in vec3 normal;uniform mat4 modelMatrix;uniform mat4 viewMatrix;uniform mat4 projectionMatrix;out vec3 vP;out vec3 vW;out vec3 vN;void main(){vP=position;vN=mat3(modelMatrix)*normal;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`
/** Bronze that mirrors the panorama of its room, and the two lights that the lamps of the room throw on the place. */
const BRONZE = `uniform vec3 cameraPosition;uniform vec3 uKey;uniform vec3 uKeyDir;uniform vec3 uRim;uniform vec3 uRimDir;${GIVE}${LOOK}
float peak(vec3 n,vec3 l,vec3 v,float a){float h=max(dot(n,normalize(l+v)),0.),q=h*h*(a*a-1.)+1.;return max(dot(n,l),0.)*a*a/(3.14159*q*q)*.25/max(dot(n,v)*.8+.2,.2);}
/* The plate is as smooth as a mirror: a lamp in it stays a soft light and burns no white hole. */
float held(float s,float a){return a<.05?s/(1.+2.9*s):s;}
vec3 bronze(vec3 w,vec3 n,vec3 v,vec3 f0,float a){vec3 p=(uFrame*vec4(w,1.)).xyz;float wide,nv=max(dot(n,v),.03);vec3 L=image(p,mat3(uFrame)*reflect(-v,n),a,wide),f=f0+(1.-f0)*pow(1.-nv,5.);return f*(L+uKey*held(peak(n,uKeyDir,v,max(a,.05)),a)+uRim*held(peak(n,uRimDir,v,max(a,.05)),a));}
vec3 falls(vec3 w,vec3 n){return textureLod(uCap,soft((uFrame*vec4(w,1.)).xyz,mat3(uFrame)*n),7.).rgb+(uKey*max(dot(n,uKeyDir),0.)+uRim*max(dot(n,uRimDir),0.))*.3183;}
`
/** The sand is a heap with a slope, a light side and a shadow, and grains that are never smaller than the eye can tell: from afar one sees coarser ones. */
const FS = `${HEAD}in vec3 vP;in vec3 vW;in vec3 vN;out vec4 o;uniform sampler2D uSwing;uniform vec4 uRun;uniform vec2 uForm;uniform vec2 uWay;${BRONZE}
vec2 outward(vec2 x){vec2 p=x/uForm.x;float r=(1.+uForm.y*uForm.y)/(2.*uForm.y);return normalize(vec2(p.x,(abs(p.y)+r-uForm.y)*(p.y<0.?-1.:1.)));}
float hash(vec2 p){vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float lies(float w,float t){float s=mix(1.4,.19,t);return exp(-w*w/(s*s))*mix(.42,1.,t);}
float inside(vec2 x){vec2 p=x/uForm.x;float r=(1.+uForm.y*uForm.y)/(2.*uForm.y);return (r-length(vec2(p.x,abs(p.y)+r-uForm.y)))*uForm.x;}
float heap(vec2 x){vec2 w=texture(uSwing,x/vec2(uForm.x,uForm.x*uForm.y)*.5+.5).rg;float a=uRun.x<.5?w.x:w.y,b=uRun.y<.5?w.x:w.y,t=uRun.z;return mix(lies(b,1.-smoothstep(0.,.35,t)),lies(a,smoothstep(.15,1.,t)),smoothstep(.1,.45,t))*smoothstep(${(RIM + 0.02).toFixed(3)},${(RIM + 0.07).toFixed(3)},inside(x));}
vec2 grains(vec2 x,float size){vec2 c=floor(x/size),f=fract(x/size)-.5;float k=hash(c),r=length(f-(vec2(hash(c+3.),hash(c+9.))-.5)*.4);return vec2(k,r);}
vec2 turned(vec2 d){return vec2(d.x*uWay.x+d.y*uWay.y,-d.x*uWay.y+d.y*uWay.x);} // from the plate to the museum
vec2 back(vec2 d){return vec2(d.x*uWay.x-d.y*uWay.y,d.x*uWay.y+d.y*uWay.x);}
void main(){vec2 x=vP.xz;float in_=inside(x),px=max(max(length(dFdx(x)),length(dFdy(x)))*.55,1e-4),t=uRun.z;vec3 v=normalize(cameraPosition-vW);
x+=uRun.w*.012*(vec2(hash(floor(x/.02)+floor(t*90.)),hash(floor(x/.02)+7.+floor(t*90.)))-.5);
float d=heap(x),e=.02,dx=heap(x+vec2(e,0.))-d,dz=heap(x+vec2(0.,e))-d;vec2 up=turned(vec2(dx,dz))/e*.03;
float l=log2(max(px*1.15/.007,1.)),l0=floor(l);vec2 g0=grains(x,.007*exp2(l0)),g1=grains(x,.014*exp2(l0));float m=smoothstep(.55,1.,l-l0),c0=step(g0.x,d*1.08-.04),c1=step(g1.x,d*1.08-.04),cover=mix(c0,c1,m),k=mix(g0.x,g1.x,m);
vec2 tilt=(vec2(hash(floor(x/(.007*exp2(l0)))+17.),hash(floor(x/(.007*exp2(l0)))+29.))-.5)*.9;vec3 n=normalize(vec3(-up.x+tilt.x,1.,-up.y+tilt.y));
vec2 to=back(uKeyDir.xz)/max(uKeyDir.y,.35);float over=max(heap(x+to*.022)-d,0.)+max(heap(x+to*.05)-d,0.)*.6;
vec3 brushed=normalize(vec3((hash(floor(vec2(in_*600.,1.)))-.5)*.012*(1.-smoothstep(.001,.004,px)),1.,0.)),plate=bronze(vW,brushed,v,vec3(.82,.55,.32),.02)*(1.-.38*smoothstep(0.,.8,over)-.2*smoothstep(.1,.6,d))+vec3(.042,.024,.012)*falls(vW,brushed)*(1.-.45*smoothstep(0.,.8,over));
vec3 sand=mix(vec3(.40,.285,.155),vec3(.58,.455,.285),hash(vec2(k*91.,3.)))*mix(.62,1.08,k)*falls(vW,n)*(1.-.35*smoothstep(0.,.8,over));
float ax=length(vec2(dFdx(in_),dFdy(in_))),wide=max(${RIM.toFixed(3)},2.2*ax),e_=clamp(in_/wide,0.,1.);vec2 out_=turned(outward(vP.xz))*mix(.55,-.35,e_);
vec3 rn=normalize(vec3(out_.x,1.,out_.y)),rim=bronze(vW,rn,v,vec3(.95,.70,.36),.16)+vec3(.20,.125,.055)*falls(vW,rn);o=give(mix(rim,mix(plate,sand,cover),smoothstep(wide-ax,wide+ax,in_)));}`
const BELL = `${HEAD}in vec3 vP;in vec3 vW;in vec3 vN;out vec4 o;${BRONZE}
/* The lamps of the room stand to one side, so one striker would shine and its sister be lost in the dark: both also get as much of them from over the shoulder of whoever looks. */
void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vW);if(!gl_FrontFacing)n=-n;float in_=gl_FrontFacing?1.:.35,band=2.-smoothstep(0.,.006,abs(vP.y-.70))-smoothstep(0.,.006,abs(vP.y-.655));vec3 tone=mix(vec3(.56,.35,.17),vec3(.80,.56,.26),band),over=normalize(v+vec3(0.,.7,0.));o=give((bronze(vW,n,v,tone,.10)+tone*(dot(uKey+uRim,vec3(.2126,.7152,.0722))*vec3(1.,.82,.6)*(.055*max(dot(n,over),0.)+min(peak(n,over,v,.30),.35)*.22))+vec3(.05,.032,.016)*falls(vW,n))*in_);}`
/** On the smallest step the dark floor has no mirror of its own: once more the panorama of the room, faint and soft, so that the folds of the wall stand in it. */
const SHEEN = `${HEAD}in vec3 vP;in vec3 vW;in vec3 vN;out vec4 o;uniform vec4 uPlate;uniform vec2 uWay;uniform float uShare;uniform vec3 cameraPosition;${GIVE}${LOOK}
void main(){vec3 v=normalize(cameraPosition-vW),r=reflect(-v,vec3(0.,1.,0.));float wide;vec3 L=image((uFrame*vec4(vW,1.)).xyz,mat3(uFrame)*r,.06,wide);o=vec4(give(L*uShare*(.35+.65*pow(1.-max(v.y,0.),3.))).rgb,1.);}`

export interface LitFrom { key: THREE.Vector3; keyFrom: THREE.Vector3; rim: THREE.Vector3; rimFrom: THREE.Vector3 }
/** The plate with its sand, flat on the floor, and its strikers. `light`: the panorama of the room; `lamps`: what its lamps throw on the middle of the plate. */
export function sandOf(id: string, u: Uniforms, light: Uniforms, lamps: LitFrom, floor: readonly (readonly [number, number])[] | null): THREE.Group | null {
  const s = SANDS[id]; if (!s) return null
  const turn = Math.PI / 2 - (s.way * Math.PI) / 180, g = new THREE.Group(); g.name = `sand ${id}`; g.position.set(s.at[0], s.y, s.at[1]); g.rotation.y = turn
  const half = Uint16Array.from(swings(s, N), (v) => THREE.DataUtils.toHalfFloat(v)), t = new THREE.DataTexture(half, N, N, THREE.RGFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true
  const run = new THREE.Vector4(0, 0, 1, 0), all = { ...u, ...light, uKey: { value: lamps.key }, uKeyDir: { value: lamps.keyFrom }, uRim: { value: lamps.rim }, uRimDir: { value: lamps.rimFrom } }, way = { value: new THREE.Vector2(Math.cos(turn), Math.sin(turn)) }
  const m = new THREE.Mesh(plateOf(s), raw(VS, FS, { ...all, uSwing: { value: t }, uRun: { value: run }, uWay: way, uForm: { value: new THREE.Vector2(s.half, s.b) } }, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }))
  m.name = 'sand'; m.renderOrder = 1; m.onBeforeRender = () => { const h = heard.get(id); if (!h) return; const a = Math.min(1, Math.max(0, now() - h.at) / RUNS); run.set(h.to, h.from, a, a < 1 ? Math.exp(-a * 2) : 0) }
  const bell = bellOf(), skin = raw(VS, BELL, all, { side: THREE.DoubleSide }), own = STRIKERS.filter((q) => q.id === id).map((_, i) => { const p = new THREE.Mesh(bell, skin), [x, z] = s.strikers[i]; p.position.set(x * s.half, 0, z * s.half); p.name = `striker ${i}`; return p }), knob = knobOf(), knobs = [-1, 1].map((x) => { const p = new THREE.Mesh(knob, skin); p.position.set(x * (s.half - 0.03), 0.004, 0); p.name = 'point'; return p }); g.add(m, ...own, ...knobs)
  const free = () => { t.dispose(); (m.material as THREE.Material).dispose(); skin.dispose(); bell.dispose(); knob.dispose() }; m.geometry.addEventListener('dispose', free)
  if (floor) {
    const shape = new THREE.ShapeGeometry(new THREE.Shape(floor.map(([x, z]) => new THREE.Vector2(x, -z)))); shape.rotateX(-Math.PI / 2); shape.translate(0, s.y + 0.003, 0)
    const f = new THREE.Mesh(shape, raw(VS, SHEEN, { ...u, ...light, uShare: { value: 0.16 } }, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })); f.name = 'folds in the floor'; f.renderOrder = 2; f.matrixAutoUpdate = false; f.matrix.copy(new THREE.Matrix4().compose(g.position, g.quaternion, g.scale).invert()); g.add(f); shape.addEventListener('dispose', () => (f.material as THREE.Material).dispose())
  }
  return g
}
function plateOf(s: Sands) {
  const n = 64, at: number[] = [], ix: number[] = []; for (let k = 0; k <= n; k++) { const x = -Math.cos((k / n) * Math.PI), z = wideAt(s.b, x) * s.half; at.push(x * s.half, 0.006, -z, x * s.half, 0.006, z); if (k) { const i = k * 2; ix.push(i - 2, i - 1, i, i - 1, i + 1, i) } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(at.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(ix); return g
}
/** A knob on each point of the plate, so that the eye sees from the door that the almond is meant. */
const knobOf = () => new THREE.LatheGeometry([[0.001, 0.15], [0.012, 0.143], [0.02, 0.128], [0.046, 0.105], [0.055, 0.082], [0.046, 0.06], [0.024, 0.044], [0.024, 0.034], [0.06, 0.022], [0.085, 0.012], [0.09, 0]].reverse().map(([r, y]) => new THREE.Vector2(r, y)), 28)
/** A small bell of the same almond plan, its mouth upward on a slim stem, the mouth hollowed between its two points. */
function bellOf() {
  const rows: [y: number, r: number, almond: number, dip: number][] = [[0, 0.001, 0, 0], [0, 0.085, 0, 0], [0.008, 0.085, 0, 0], [0.018, 0.03, 0, 0], [0.05, 0.013, 0, 0], [0.56, 0.011, 0, 0], [0.575, 0.02, 0, 0], [0.59, 0.012, 0, 0], [0.62, 0.014, 0.2, 0], [0.628, 0.05, 0.8, 0], [0.645, 0.058, 1, 0], [0.72, 0.071, 1, 0], [HIGH - 0.03, 0.082, 1, 0.5], [HIGH, 0.086, 1, 1], [HIGH - 0.002, 0.079, 1, 1], [0.72, 0.064, 1, 0], [0.64, 0.05, 1, 0], [0.636, 0.001, 1, 0]]
  const n = 40, b = 0.74, at: number[] = [], ix: number[] = []; rows.forEach(([y, r, al, dip], j) => { for (let k = 0; k <= n; k++) { const a = (k / n) * Math.PI * 2, c = Math.cos(a), z = Math.sign(Math.sin(a)) * wideAt(b, c); at.push(r * c, y - dip * 0.04 * (1 - c * c), r * (Math.sin(a) * (1 - al) + z * al)); if (j && k) { const i = j * (n + 1) + k; ix.push(i - n - 2, i - 1, i - n - 1, i - n - 1, i - 1, i) } } })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setIndex(ix); g.computeVertexNormals(); return g
}
