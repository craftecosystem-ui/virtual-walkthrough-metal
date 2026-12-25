import * as THREE from 'three'
import type { Gong } from '../world/gong'
import { Sand, SANDY, SHOWN, TABLE, texels, WIDE } from '../world/figures'
import { loudest, PITCH, HIGH, LOW } from '../sound/gongTones'
import { noteAt, SA } from '../sound/tuning'
import { HEAD, raw, type Uniforms } from './glsl'

export const SOUND = 343, SWAY = (2 * LOW - HIGH) * PITCH, FADE = 1.7
export function shiver(age: number, far: number, hard: number): number {
  const t = age - far / SOUND; if (t < 0) return 0
  return (hard / (1 + far / 25)) * Math.exp(-t / FADE) * Math.min(1, t * 30) * (0.55 + 0.45 * Math.cos(2 * Math.PI * SWAY * t))
}
export const SHIVER = `uniform vec4 uBlow;uniform vec2 uWake;
float shiver(vec3 at){float l=distance(at,vec3(0.,uBlow.z,0.)),t=uBlow.x-l/${SOUND.toFixed(1)};return t<0.?0.:uBlow.y/(1.+l/25.)*exp(-t/${FADE.toFixed(2)})*min(1.,t*30.)*(.55+.45*cos(${(2 * Math.PI * SWAY).toFixed(4)}*t));}
float wake(vec3 at){float r=length(at.xz);if(r>13.)return 0.;float d=(at.y-uWake.x)*sign(uWake.y+1e-6),k=d>0.?exp(-d/1.6):exp(d/4.5);return uWake.y*k;}
`

export const SAND = `uniform sampler2D uLines;uniform vec4 uTurns;uniform vec4 uWaves;uniform float uHeap;
float speck(vec2 p){vec2 i=floor(p);return fract(sin(dot(i,vec2(127.1,311.7)))*43758.5453);}
void sand(vec2 p,inout vec3 base,inout vec3 orm,inout vec2 m){
  float r=length(p),a=atan(p.x,-p.y),u=(r-${TABLE.inner.toFixed(3)})/${(TABLE.outer - TABLE.inner).toFixed(3)}*${(TABLE.samples - 1).toFixed(1)}+.5,s=1./${TABLE.samples.toFixed(1)};
  vec4 w=texture(uLines,vec2(u*s,.5)),d=(texture(uLines,vec2((u+.5)*s,.5))-texture(uLines,vec2((u-.5)*s,.5)))*${((TABLE.samples - 1) / (TABLE.outer - TABLE.inner)).toFixed(4)},c=cos(uWaves*a-uTurns),n=sin(uWaves*a-uTurns);
  float f=dot(w,c);vec2 g=vec2(dot(d,c),-dot(w*uWaves,n)/r);float l=max(length(g),.25),e=abs(f)/l,wide=${WIDE.heap}/max(uHeap,.15),in_=smoothstep(${SANDY.from.toFixed(2)},${(SANDY.from + 0.03).toFixed(2)},r)*smoothstep(${SANDY.to.toFixed(2)},${(SANDY.to - 0.03).toFixed(2)},r);
  float lie=exp(-e*e/(wide*wide))*(.25+.75*uHeap)*in_,px=length(fwidth(p)),fine=smoothstep(.012,.004,px),k=mix(.5,speck(p*420.),fine),cover=clamp(smoothstep(.42,.66,lie+(k-.5)*.35)+step(1.-.05*in_*(1.-.6*uHeap),k)*fine,0.,1.);
  float ring=max(1.-smoothstep(.0055,.0055+px,abs(r-1.74)),1.-smoothstep(.0055,.0055+px,abs(r-4.30)));vec3 plate=mix(vec3(.042,.039,.043),vec3(.787,.448,.112),ring);
  base=mix(plate,mix(vec3(.059,.029,.0107),vec3(.342,.191,.076),k),cover);orm=vec3(1.,mix(.24,.95,cover),1.-cover);
  vec2 out_=p/r,turn_=vec2(-out_.y,out_.x),fall=(out_*g.x+turn_*g.y)/l*sign(f);m=(fall*(-2.*e/(wide*wide))*lie*.0085)*-1.;m=vec2(m.x,-m.y)+(vec2(k,speck(p*420.+17.))-.5)*.25*cover;
}
`

const DUST = 220
const DUST_VS = `${HEAD}in vec3 position;in vec4 at;uniform mat4 viewMatrix;uniform mat4 projectionMatrix;uniform vec4 uBlow;uniform vec2 uPuff;out vec2 q;out float k;
void main(){float t=uPuff.x-at.w*.35;q=position.xy;k=uPuff.y*smoothstep(0.,.25,t)*exp(-max(t,0.)/1.9);if(k<.004){gl_Position=vec4(2.,2.,2.,1.);return;}
float a=at.x,out_=1.-exp(-t*1.4);vec3 p=vec3(sin(a)*(at.y+at.z*out_*.7),uBlow.w+.03+.34*out_*at.w-.05*t*t*(.3+at.z)*step(.9,out_),-cos(a)*(at.y+at.z*out_*.7));
vec4 c=viewMatrix*vec4(p,1.);float s=.10+.30*out_;c.xy+=position.xy*s;k*=clamp(-c.z*.8-.4,0.,1.)*.05/(s*4.);gl_Position=projectionMatrix*c;}`
const DUST_FS = `${HEAD}in vec2 q;in float k;out vec4 o;uniform float uExpo;void main(){float d=dot(q,q)*4.;if(d>1.)discard;float a=k*(1.-d)*(1.-d);vec3 c=vec3(1.,.72,.42)*.5*uExpo;o=vec4(c/(1.+c.r)*a,a);}`

export class Answer {
  readonly uniforms: Uniforms = { uBlow: { value: new THREE.Vector4(1e3, 0, 0, 0) }, uWake: { value: new THREE.Vector2() }, uPuff: { value: new THREE.Vector2(1e3, 0) }, uLines: { value: null }, uTurns: { value: new THREE.Vector4() }, uWaves: { value: new THREE.Vector4() }, uHeap: { value: 1 } }
  readonly sand: Sand
  readonly dust: THREE.Mesh
  private map: THREE.DataTexture
  private data = new Uint16Array(TABLE.samples * SHOWN)
  private age = 1e3
  private side: number
  private loud = 1
  constructor(private g: Gong, u: Uniforms) {
    this.side = Math.PI / 2; this.sand = new Sand(this.rest(), this.side)
    this.map = new THREE.DataTexture(this.data, TABLE.samples, 1, THREE.RGBAFormat, THREE.HalfFloatType); this.map.magFilter = this.map.minFilter = THREE.LinearFilter; this.uniforms.uLines.value = this.map; this.write()
    const q = new THREE.InstancedBufferGeometry(), at = new Float32Array(DUST * 4); for (let i = 0; i < DUST; i++) { const h = (k: number) => { const s = Math.sin((i + 1) * k) * 43758.5453; return s - Math.floor(s) }; at.set([h(12.99) * 2 * Math.PI, 4.6 + 5 * Math.sqrt(h(78.23)), h(37.72), h(9.151)], i * 4) }
    q.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3]); q.setAttribute('at', new THREE.InstancedBufferAttribute(at, 4)); q.instanceCount = DUST
    this.dust = new THREE.Mesh(q, raw(DUST_VS, DUST_FS, { ...u, ...this.uniforms }, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); this.dust.name = 'gong dust'; this.dust.frustumCulled = false; this.dust.renderOrder = 11; this.dust.visible = false
  }
  private rest() { return (SA / 2) * noteAt(this.g.y) }
  struck() { this.age = 0; this.loud = 1; this.side = this.g.blow.side < 0 ? (3 * Math.PI) / 2 : Math.PI / 2 }
  step(dt: number, still: boolean) {
    const g = this.g, b = g.blow, rides = g.state === 'moving', k = still ? 0 : 1; this.age += dt; if (rides || g.state === 'hush') this.loud *= Math.exp(-dt / 0.14); const rings = this.age < 9 && !rides && g.state !== 'hush', tone = rings ? loudest(b, this.age) : null
    const push = rides ? 0.25 + 0.75 * Math.min(1, Math.abs(g.v) / 2) : tone ? Math.min(1, tone.push * 1.4) : 0, hz = rides ? this.rest() : tone ? tone.hz * noteAt(g.y) : this.rest()
    if (push > 0) { this.sand.step(dt, hz, this.side, push); this.write() }
    ;(this.uniforms.uBlow.value as THREE.Vector4).set(this.age, b.hard * k * this.loud, g.y, g.y); (this.uniforms.uWake.value as THREE.Vector2).set(g.y, k * g.v); (this.uniforms.uPuff.value as THREE.Vector2).set(this.age, k * b.hard); this.dust.visible = k > 0 && this.age < 9
  }
  private write() {
    const l = this.sand.lines(), t = texels(l); for (let i = 0; i < t.length; i++) this.data[i] = THREE.DataUtils.toHalfFloat(t[i]); this.map.needsUpdate = true
    ;(this.uniforms.uTurns.value as THREE.Vector4).set(l[0].turn, l[1].turn, l[2].turn, l[3].turn); (this.uniforms.uWaves.value as THREE.Vector4).set(l[0].n, l[1].n, l[2].n, l[3].n); this.uniforms.uHeap.value = this.sand.heap
  }
  dispose() { this.map.dispose(); this.dust.geometry.dispose(); (this.dust.material as THREE.Material).dispose() }
}
