import * as THREE from 'three'
import { GIVE, HAZE, HEAD, raw, type Uniforms } from './glsl'

/** From this height on a flame is a fire: it has tongues and no halo, and its light on the things about it is that of the lamps of its room. */
export const FIRE_FROM = 0.5
export const smallFlames = (list: Float32Array) => { const out: number[] = []; for (let i = 0; i < list.length; i += 4) if (list[i + 3] < FIRE_FROM) out.push(list[i], list[i + 1], list[i + 2], list[i + 3]); return Float32Array.from(out) }
const VS = `${HEAD}in vec3 position;in vec4 at;uniform mat4 modelMatrix;uniform mat4 viewMatrix;uniform mat4 projectionMatrix;uniform float uTime;uniform float uTall;out vec2 q;out float k;flat out float id;flat out float fire;out vec3 at_;
void main(){at_=(modelMatrix*vec4(at.xyz+vec3(0.,at.w*.5,0.),1.)).xyz;fire=step(${FIRE_FROM.toFixed(2)},at.w);id=fract(dot(at.xz,vec2(.7549,.5698))+at.y*.31);float tall=at.w*(1.+.07*sin(uTime*6.3+id*41.)+.05*sin(uTime*11.7+id*97.));vec4 c=viewMatrix*modelMatrix*vec4(at.xyz,1.);vec3 up=normalize(mat3(viewMatrix)*vec3(0.,1.,0.)),side=normalize(cross(up,-c.xyz)),lean=side*(.05*sin(uTime*3.1+id*63.)+.03*sin(uTime*7.9+id*29.))*tall;
float px=2.*-c.z/(projectionMatrix[1][1]*uTall),wide=max(tall,px*1.6);k=tall/wide;k*=k;q=mix(vec2(position.x*2.6,position.y*3.6-1.3),vec2(position.x*1.3,position.y*1.16-.04),fire);
vec3 p=c.xyz+side*(q.x*wide)+up*(tall*.5+(q.y-.5)*wide)+lean*max(q.y,0.);gl_Position=projectionMatrix*vec4(p,1.);vec4 z=projectionMatrix*vec4(p*(1.-min(.45,1.1*wide/max(-c.z,.1))),1.);gl_Position.z=z.z/z.w*gl_Position.w;}`
const FS = `${HEAD}in vec2 q;in float k;flat in float id;flat in float fire;in vec3 at_;out vec4 o;uniform float uTime;uniform vec3 cameraPosition;${GIVE}${HAZE}uniform vec3 uFlame;
float dot_(vec2 p){vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float grain(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(dot_(i),dot_(i+vec2(1.,0.)),f.x),mix(dot_(i+vec2(0.,1.)),dot_(i+vec2(1.,1.)),f.x),f.y);}
void main(){
  if(fire>.5){float t=clamp(q.y,0.,1.),s=id*57.;vec2 p=vec2(q.x*4.2+s,q.y*2.6-uTime*1.5);float n=grain(p)*.6+grain(p*2.3+7.)*.28+grain(p*5.1+3.)*.12,x=q.x+(n-.5)*.42*t+.05*t*sin(uTime*2.1+s);
    float wide=.40*pow(1.-t,.62)*(.72+.28*smoothstep(0.,.16,t)),d=1.-abs(x)/max(wide,1e-3),body=clamp(d*1.7-n*(.35+1.25*t)+.18,0.,1.)*smoothstep(0.,.05,q.y)*(1.-smoothstep(.86,1.,q.y));
    vec3 c=mix(vec3(.7,.12,.02),vec3(1.2,.31,.07),smoothstep(.1,.75,body));c=mix(c,vec3(4.,1.6,.6),smoothstep(.25,.75,d-n*.45-.55*t)*body);float dense=k*(1.-pow(1.-body,1.7))*.92;o=vec4(give(hazed(c,at_,cameraPosition)).rgb*dense,dense);return;}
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
  o=give(c*k);
}`

/** A list in two: the small flames, which shine through each other, and the fires, which cover what is behind them. */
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
  light(all: Float32Array, name: string): THREE.Mesh {
    const big = bigFlames(all), m = this.lit(big.length === all.length ? all : smallFlames(all), name, big.length === all.length ? this.fire : this.stuff); if (big.length && big.length < all.length) m.add(this.lit(big, `${name} fire`, this.fire)); return m
  }
  private lit(list: Float32Array, name: string, stuff: THREE.Material): THREE.Mesh {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.quad, 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('at', new THREE.InstancedBufferAttribute(list, 4)); g.instanceCount = list.length / 4
    const b = new THREE.Box3(), v = new THREE.Vector3(); let most = 0; for (let i = 0; i < list.length; i += 4) { most = Math.max(most, list[i + 3]); b.expandByPoint(v.set(list[i], list[i + 1], list[i + 2])) } g.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 0.3 + (most < FIRE_FROM ? 0 : most * 1.2)
    const m = new THREE.Mesh(g, stuff); m.name = `flames ${name}`; m.renderOrder = 12; return m
  }
  dispose() { this.stuff.dispose(); this.fire.dispose() }
}
