import * as THREE from 'three'
import { skied } from '../sutradhar/light'
import { GIVE, HEAD, raw, type Uniforms } from './glsl'
import { DAY, HOURS, type Hours, NIGHT } from './hours'
import { type Clouds, skyWith } from './clouds'
import { COVERED, GREY, WEATHER } from './wet'

export const SUN = new THREE.Vector3(...((az, el) => [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)] as const)((292 * Math.PI) / 180, (3 * Math.PI) / 180))
export const SKY = `
uniform vec3 uSun;
float skyHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float skyNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(skyHash(i),skyHash(i+vec2(1.,0.)),f.x),mix(skyHash(i+vec2(0.,1.)),skyHash(i+1.),f.x),f.y);}
float skyCloud(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*skyNoise(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
vec3 skyWest(float e){vec3 c=vec3(.056,.0455,.0525);c=mix(c,vec3(.3025,.1815,.132),smoothstep(-30.0,-4.0,e));c=mix(c,vec3(1.,.36,.1),smoothstep(-4.0,-0.3,e));c=mix(c,vec3(1.35,.4995,.135),smoothstep(-0.3,1.5,e));c=mix(c,vec3(.92,.368,.1288),smoothstep(1.5,4.5,e));c=mix(c,vec3(.45,.2,.11),smoothstep(4.5,9.0,e));c=mix(c,vec3(.174,.105,.108),smoothstep(9.0,15.0,e));c=mix(c,vec3(.0516,.0537,.0903),smoothstep(15.0,24.0,e));c=mix(c,vec3(.0149,.0254,.0595),smoothstep(24.0,38.0,e));c=mix(c,vec3(.0051,.0111,.0315),smoothstep(38.0,60.0,e));c=mix(c,vec3(.0023,.0057,.0182),smoothstep(60.0,90.0,e));return c;}
vec3 skyEast(float e){vec3 c=vec3(.024,.03,.045);c=mix(c,vec3(.06,.069,.099),smoothstep(-30.0,-3.0,e));c=mix(c,vec3(.0756,.0812,.126),smoothstep(-3.0,0.0,e));c=mix(c,vec3(.1102,.0841,.1305),smoothstep(0.0,3.0,e));c=mix(c,vec3(.106,.0716,.114),smoothstep(3.0,8.0,e));c=mix(c,vec3(.0483,.0462,.084),smoothstep(8.0,14.0,e));c=mix(c,vec3(.017,.0255,.0578),smoothstep(14.0,24.0,e));c=mix(c,vec3(.0069,.0135,.0367),smoothstep(24.0,40.0,e));c=mix(c,vec3(.0032,.0076,.0223),smoothstep(40.0,62.0,e));c=mix(c,vec3(.0023,.0057,.0182),smoothstep(62.0,90.0,e));return c;}
float skySide(vec3 d){return pow(smoothstep(-.75,1.,dot(normalize(d.xz+1e-5),normalize(uSun.xz))),1.7);}
vec3 skyAt(vec3 d){float e=degrees(asin(clamp(d.y,-1.,1.)));return mix(skyEast(e),skyWest(e),skySide(d));}
`
/** How much of the haze lies over the horizon of the sky's picture: in the open air, and seen from within a bell, where its rim cuts out just that band. */
export const HAZE_OPEN = 0.7, HAZE_BELL = 0.25
const VS = `${HEAD}in vec3 position;uniform mat4 viewMatrix;uniform mat4 projectionMatrix;uniform vec3 cameraPosition;out vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*viewMatrix*vec4(position*9000.+cameraPosition,1.);gl_Position.z=gl_Position.w*.9999995;}`
export const FS = `${HEAD}in vec3 vD;out vec4 o;uniform vec3 cameraPosition;uniform float uTime;uniform samplerCube uSky;uniform float uSkyOn;uniform float uHaze;uniform float uAbove;${GIVE}${HOURS}${WEATHER}${GREY}${SKY}${NIGHT}${DAY}${COVERED}
vec3 veil(vec3 d,vec3 c){float e=degrees(asin(clamp(d.y,-1.,1.))),s=skySide(d),r=.55;vec2 q=mat2(cos(r),-sin(r),sin(r),cos(r))*(vec2(d.x,-d.z)/max(d.y+.1,.02))*vec2(.34,1.25);float w=skyNoise(q*1.4),a=smoothstep(.56,.84,.72*skyCloud((q+vec2(w*.9,w*.5))*.72+3.1)+.46*skyNoise(q*3.2+9.))*smoothstep(1.,9.,e)*(1.-smoothstep(24.,64.,e))*.8;vec3 low=mix(vec3(.2352,.168,.21),vec3(1.05,.4935,.2835),s),high=mix(vec3(.0918,.0952,.1496),vec3(.39,.21,.2),s);return mix(c,mix(low,high,smoothstep(10.,44.,e)),a);}
void main(){vec3 d=normalize(vD),c=vec3(0.);if(uAbove>.5&&d.y<0.)discard;
if(uSkyOn<1.){if(d.y>-.004)c=veil(d,skyAt(d));
else{float t=min((cameraPosition.y+150.)/-d.y,16000.);vec2 p=(cameraPosition.xz+d.xz*t)*.0042+vec2(uTime*.002,0.);float k=skyCloud(p),e=skyCloud(p+uSun.xz*.35),lit=clamp((k-e)*2.4+.45,0.,1.);vec3 h=skyAt(normalize(vec3(d.x,.012,d.z)));vec3 cl=mix(vec3(.030,.036,.075),vec3(.62,.33,.21),lit*lit)*(.55+.7*k);c=mix(cl,h,1.-exp(-t*.00034));}}
if(uSkyOn>0.){vec3 k=texture(uSky,d).rgb;float e=abs(degrees(asin(clamp(d.y,-1.,1.)))+.15),w=smoothstep(-.6,1.,dot(d.xz,uSun.xz)/length(uSun.xz));k=mix(k,mix(vec3(.150,.135,.170),vec3(.80,.38,.17),w),uHaze*exp(-pow(e,1.4)));c=mix(c,k,uSkyOn);}
if(d.y>.1){float east=1.-smoothstep(-.6,.5,dot(normalize(d.xz+1e-5),normalize(uSun.xz)));vec2 q=d.xz/(d.y+.35)*160.,i=floor(q);float h=skyHash(i);if(h>.985){vec2 f=fract(q)-.5-.3*(vec2(skyHash(i+7.),skyHash(i+3.))-.5);c+=vec3(.75,.85,1.)*(1.-smoothstep(.0,.12,length(f)))*smoothstep(.18,.7,d.y)*(.25+.75*east)*(h-.985)*40.;}}
if(uHours.x>0.)c=mix(c,nightAt(d,uSkyOn),uHours.x);
if(uHours.y>0.)c=mix(c,dayAt(d,uSkyOn),uHours.y);
if(uCloudy>0.)c=covered(c,d);
o=give(c);}`

export class Sky {
  readonly mesh: THREE.Mesh
  private on: THREE.IUniform = { value: 0 }
  /** The sky's picture and how much of it is shown, for glass that looks at it. */
  get seen(): Uniforms { return { uSky: this.map, uSkyOn: this.on } }
  private map: THREE.IUniform<THREE.Texture | null> = { value: null }
  /** 1 while a floor mirrors the sky: no mirrored ray goes down, and what lies under the horizon would only be drawn into its blur. */
  readonly above: THREE.IUniform<number> = { value: 0 }
  private haze: THREE.IUniform<number> = { value: HAZE_OPEN }
  constructor(scene: THREE.Scene, u: Uniforms, hours: Hours) {
    u.uSun = { value: SUN.clone() }
    this.mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), raw(VS, skied(FS), { ...u, ...hours.uniforms, uSky: this.map, uSkyOn: this.on, uHaze: this.haze, uAbove: this.above }, { side: THREE.BackSide, depthWrite: false })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 10; this.mesh.name = 'sky'; scene.add(this.mesh)
  }
  clouds: Clouds | null = null
  /** Gives the sky clouds with a body, before anything of it has been drawn. */
  cloud(clouds: Clouds) {
    const m = this.mesh.material as THREE.RawShaderMaterial; this.clouds = clouds; m.fragmentShader = skyWith(m.fragmentShader); Object.assign(m.uniforms, clouds.uniforms); m.needsUpdate = true; const size = new THREE.Vector4(); this.mesh.onBeforeRender = (gl, _s, camera) => { gl.getCurrentViewport(size); clouds.lens.set(camera, size.z, size.w); m.uniformsNeedUpdate = true }
    this.sea = clouds.surface(m.uniforms); this.mesh.add(...this.sea)
  }
  private sea: THREE.Mesh[] = []
  show(picture: THREE.Texture | null, dt: number, within = false) {
    this.clouds?.fade(dt)
    const haze = within ? HAZE_BELL : HAZE_OPEN; this.haze.value += (haze - this.haze.value) * (dt ? 1 - Math.exp(-dt * 2.2) : 1)
    if (picture) this.map.value = picture; else { this.map.value = null; this.on.value = 0; return }
    this.on.value = dt ? Math.min(1, (this.on.value as number) + dt / 1.5) : 1
  }
  dispose() { this.clouds?.dispose(); for (const m of this.sea) { m.geometry.dispose(); (m.material as THREE.Material).dispose() } this.mesh.removeFromParent(); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose() }
}
