import * as THREE from 'three'
import { GIVE, HAZE, HEAD, raw, type Uniforms, ONLY } from './glsl'

/** From this height on a flame is a fire: it has tongues and no halo, and its light on the things about it is that of the lamps of its room. */
export const FIRE_FROM = 0.5
/** The colours of the flames were chosen at this exposure, in stops. In a room with another one they are given the other way, so that they look the same in the picture. */
export const CHOSEN = 0.5
export const ownLight = (expose?: number) => 2 ** (CHOSEN - (expose ?? CHOSEN))
/** The fires under the Round burn half as high as they were drawn: most of their light comes from the bed of embers. None becomes a small flame by it. */
export const lowered = (l: Float32Array) => l.map((v, i) => (i % 4 === 3 ? Math.max(FIRE_FROM, v / 2) : v))
export const smallFlames = (list: Float32Array) => { const out: number[] = []; for (let i = 0; i < list.length; i += 4) if (list[i + 3] < FIRE_FROM) out.push(list[i], list[i + 1], list[i + 2], list[i + 3]); return Float32Array.from(out) }
const VS = `${HEAD}in vec3 position;in vec4 at;in float lit;uniform mat4 modelMatrix;uniform mat4 viewMatrix;uniform mat4 projectionMatrix;uniform float uTime;uniform float uTall;out vec2 q;out float k;flat out float id;flat out float fire;flat out float own;out vec3 at_;
void main(){own=lit;at_=(modelMatrix*vec4(at.xyz+vec3(0.,at.w*.5,0.),1.)).xyz;fire=step(${FIRE_FROM.toFixed(2)},at.w);id=fract(dot(at.xz,vec2(.7549,.5698))+at.y*.31);float tall=at.w*(1.+.07*sin(uTime*6.3+id*41.)+.05*sin(uTime*11.7+id*97.));vec4 c=viewMatrix*modelMatrix*vec4(at.xyz,1.);vec3 up=normalize(mat3(viewMatrix)*vec3(0.,1.,0.)),side=normalize(cross(up,-c.xyz)),lean=side*(.05*sin(uTime*3.1+id*63.)+.03*sin(uTime*7.9+id*29.))*tall;
float px=2.*-c.z/(projectionMatrix[1][1]*uTall),wide=max(tall,px*1.6);k=tall/wide;k*=k;q=mix(vec2(position.x*2.6,position.y*3.6-1.3),vec2(position.x*1.3,position.y*1.16-.04),fire);
vec3 p=c.xyz+side*(q.x*wide)+up*(tall*.5+(q.y-.5)*wide)+lean*max(q.y,0.);gl_Position=projectionMatrix*vec4(p,1.);vec4 z=projectionMatrix*vec4(p*(1.-min(.45,1.1*wide/max(-c.z,.1))),1.);gl_Position.z=z.z/z.w*gl_Position.w;}`
export const FS = `${HEAD}in vec2 q;in float k;flat in float id;flat in float fire;flat in float own;in vec3 at_;out vec4 o;uniform float uTime;uniform vec3 cameraPosition;${GIVE}${ONLY}${HAZE}uniform vec3 uFlame;
float dot_(vec2 p){vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float grain(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(dot_(i),dot_(i+vec2(1.,0.)),f.x),mix(dot_(i+vec2(0.,1.)),dot_(i+vec2(1.,1.)),f.x),f.y);}
void main(){
  if(fire>.5){float t=clamp(q.y,0.,1.),s=id*57.,n=grain(vec2(q.x*5.+s,q.y*2.4-uTime*1.6))*.62+grain(vec2(q.x*12.+s+7.,q.y*5.2-uTime*2.7))*.38,x=q.x+(n-.5)*.34*t+.05*t*sin(uTime*2.1+s+t*4.);
    float e=clamp(1.-x*x*4.,0.,1.),top=e*(.30+.95*pow(grain(vec2(x*8.5+s*1.7,uTime*.9+s)),1.3)),d=1.-t/max(top,.02);
    float body=smoothstep(0.,.55,d+(n-.5)*(.7+1.9*t))*sqrt(e)*smoothstep(0.,.14,q.y+(n-.5)*.10)*(1.-smoothstep(.72,.98,t)),heat=smoothstep(.7,1.,body)*smoothstep(.62,1.02,n+.45*e)*smoothstep(.05,.2,t)*(1.-smoothstep(.16,.5,t));
    vec3 c=mix(mix(vec3(.30,.050,.003),vec3(.62,.16,.008),smoothstep(.15,.75,body)),vec3(1.15,.50,.016),heat);o=vec4(give(hazed(c/uExpo,at_,cameraPosition)).rgb,.92)*(k*body);return;}
  float t=clamp(q.y,0.,1.),sway=.055*t*t*sin(q.y*7.-uTime*7.3+id*43.)+.03*t*sin(q.y*13.-uTime*12.1+id*91.);
  float x=q.x-sway,r=.163*pow(sin(3.14159*pow(t,.62)),.9)*(1.-.35*t),w=max(fwidth(q.x),1e-4);
  float inside=step(0.,q.y)*step(q.y,1.),deep=1.-clamp(abs(x)/max(r,1e-3),0.,1.),far=smoothstep(.02,.12,w);
  float soft=mix(smoothstep(0.,.42,deep),smoothstep(r+w,r-w,abs(x)),far)*inside;
  vec3 root=vec3(.004,.008,.045),amber=vec3(.30,.105,.022),body=vec3(1.,.60,.19),tip=vec3(.42,.11,.015);
  vec3 c=mix(root,amber,smoothstep(.05,.24,t));c=mix(c,body,smoothstep(.20,.46,t));c=mix(c,tip,smoothstep(.70,1.,t));
  float wick=(1.-smoothstep(.010,.022,abs(x)))*step(q.y,.13)*inside*(1.-far);
  c*=uFlame.x*mix(.55,1.,deep)*soft;c*=1.-wick;
  vec2 g=vec2(q.x,q.y-.42);float d=length(g),halo=max(1.-d/1.8,0.);
  c+=vec3(1.,.56,.22)*uFlame.y*halo*halo*halo/(1.+d*d*22.);
  o=only(give(c*k*own));
}`

/** A list in two: the small flames, which shine through each other, and the fires. Light alone would turn them white before a bright sky, so they also cover what is behind them; their colours are told as they appear, whatever the exposure of the room. */
export const bigFlames = (list: Float32Array) => { const out: number[] = []; for (let i = 0; i < list.length; i += 4) if (list[i + 3] >= FIRE_FROM) out.push(list[i], list[i + 1], list[i + 2], list[i + 3]); return Float32Array.from(out) }

export class Flames {
  readonly root = new THREE.Group()
  private quad = new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0])
  private stuff: THREE.RawShaderMaterial
  private fire: THREE.RawShaderMaterial
  constructor(u: Uniforms, tall: THREE.IUniform) {
    this.root.name = 'flames'
    this.stuff = raw(VS, FS, { ...u, uTall: tall, uFlame: { value: new THREE.Vector3(6, 1.1, 0) } }, { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor })
    this.fire = this.stuff.clone(); this.fire.uniforms = this.stuff.uniforms; this.fire.blendDst = THREE.OneMinusSrcAlphaFactor
  }
  light(all: Float32Array, name: string, low = false, expose?: number): THREE.Mesh {
    const fires = bigFlames(all), big = low ? lowered(fires) : fires, m = this.lit(big.length === all.length ? big : smallFlames(all), name, big.length === all.length ? this.fire : this.stuff, big.length === all.length ? 1 : ownLight(expose)); if (big.length && big.length < all.length) m.add(this.lit(big, `${name} fire`, this.fire, 1)); return m
  }
  private lit(list: Float32Array, name: string, stuff: THREE.Material, own: number): THREE.Mesh {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.quad, 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('at', new THREE.InstancedBufferAttribute(list, 4)); g.setAttribute('lit', new THREE.InstancedBufferAttribute(new Float32Array(list.length / 4).fill(own), 1)); g.instanceCount = list.length / 4
    const b = new THREE.Box3(), v = new THREE.Vector3(); let most = 0; for (let i = 0; i < list.length; i += 4) { most = Math.max(most, list[i + 3]); b.expandByPoint(v.set(list[i], list[i + 1], list[i + 2])) } g.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 0.3 + (most < FIRE_FROM ? 0 : most * 1.2)
    const m = new THREE.Mesh(g, stuff); m.name = `flames ${name}`; m.renderOrder = 12; return m
  }
  dispose() { this.stuff.dispose(); this.fire.dispose() }
}
