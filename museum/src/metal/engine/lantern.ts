import * as THREE from 'three'
import type { Uniforms } from './glsl'
import { GIVE, HEAD, raw } from './glsl'
import { LOOK } from './metal'

/** The glasses of the lanterns on the fourth stall, as they lie before a stall that looks along x: the middle, half the girth, half the height, and whether a flame burns in it. */
const GLASSES: readonly (readonly [x: number, y: number, z: number, wide: number, high: number, lit: 0 | 1])[] = [
  [-63.54, 17.4008, -1.1, 0.0561, 0.0813, 1], [-63.54, 17.4008, -0.55, 0.0561, 0.0813, 0], [-63.54, 17.4008, 0, 0.0561, 0.0813, 1], [-63.54, 17.4008, 0.55, 0.0561, 0.0813, 0], [-63.54, 17.4008, 1.1, 0.0561, 0.0813, 1],
  [-63.15, 16.6058, -0.85, 0.0561, 0.0813, 0], [-63.05, 16.6545, -1.25, 0.0727, 0.1053, 0], [-63.02, 16.635, -0.45, 0.0642, 0.0957, 0], [-63.1, 16.695, 0.1, 0.0858, 0.1244, 1], [-63.15, 16.6545, 1.02, 0.0727, 0.1053, 0], [-63.04, 16.6155, 0.62, 0.0582, 0.0861, 0],
]
const TURN = THREE.MathUtils.degToRad(-8.5), ROUND = 24, HIGH = 9
/** How far away the glasses are still shown, in metres; from there on the stalls are drawn in their plainer form, which has its own. */
const SIGHT = 14
const VS = `${HEAD}in vec3 position;in vec4 at;in vec2 size;uniform mat4 viewMatrix;uniform mat4 projectionMatrix;out vec3 vW;out vec3 vQ;out vec3 vN;flat out vec4 vAt;flat out vec2 vSize;
void main(){vec3 s=size.xyx,p=at.xyz+position*s;vW=p;vQ=position;vN=position/s;vAt=at;vSize=size;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`
/** Clear thin glass: it mirrors what is about it, most at its rim, and is a little darker there. In a lit one a flame stands on its wick, reckoned from the line of sight, so that it has a place inside the glass; its light fades towards the rim. Only the wall in front draws the flame. */
const FS = `${HEAD}in vec3 vW;in vec3 vQ;in vec3 vN;flat in vec4 vAt;flat in vec2 vSize;out vec4 o;uniform vec3 cameraPosition;uniform float uTime;${GIVE}${LOOK}
void main(){
  vec3 v=normalize(cameraPosition-vW),n=normalize(vN);bool front=dot(n,v)>0.;if(!front)n=-n;float nv=clamp(dot(n,v),.03,1.),f=.04+.96*pow(1.-nv,5.);f=2.*f/(1.+f);float wide;
  vec3 p=(uFrame*vec4(vW,1.)).xyz,R=mat3(uFrame)*reflect(-v,n),c=image(p,R,.0144,wide)*f+disc(p,R,.0144)*f;float cover=min(1.,f+(front?.05+.25*pow(1.-nv,3.):0.));
  if(front){
    vec3 s=vSize.xyx,e=(cameraPosition-vAt.xyz)/s,d=normalize(-v/s);float t=-dot(e.xz,d.xz)/max(dot(d.xz,d.xz),1e-4);vec3 q=e+d*t;vec2 side=normalize(vec2(-d.z,d.x));float x=dot(q.xz,side),y=q.y,tick=vAt.w*(uTime*(1.+.13*fract(vAt.x*7.3+vAt.z*3.1))+vAt.z*9.);
    float wick=(1.-smoothstep(.09,.12,abs(x)))*(1.-smoothstep(-.56,-.52,y)),stem=(1.-smoothstep(.02,.035,abs(x)))*(1.-smoothstep(-.47,-.44,y))*smoothstep(-.58,-.55,y);
    c=mix(c,c+vec3(.05,.036,.016),wick*(1.-cover));cover=max(cover,.92*max(wick,stem));
    if(vAt.w>.5){
      float sway=.035*sin(tick*5.1)+.02*sin(tick*11.7+1.3),h=(y+.5)/(.98+.06*sin(tick*7.3)),k=clamp(h,0.,1.),w=.235*sqrt(k)*pow(1.-k,.8)+.012,b=abs(x-sway*k*k)/w,body=(1.-smoothstep(.35,1.05,b))*smoothstep(0.,.05,h)*(1.-smoothstep(.9,1.,h));
      vec3 hot=mix(vec3(1.,.40,.09),vec3(1.,.78,.42),(1.-smoothstep(.1,.9,b))*smoothstep(0.,.35,k));hot=mix(vec3(.25,.33,.75)*.35,hot,smoothstep(.02,.2,k));
      float r2=x*x+(y+.05)*(y+.05)*.7,rim=1.-pow(1.-nv,2.);c+=(hot*body*1.8+vec3(1.,.42,.11)*(.68*exp(-9.*r2)+.12*exp(-2.2*r2))*rim)*(1.+.05*sin(tick*9.1));cover=max(cover,.8*body);
    }
  }
  o=give(c);o.a=cover;
}`
/** All glasses in one drawing. */
export function lanterns(u: Uniforms): { mesh: THREE.Mesh; show(eye: THREE.Vector3, on: boolean): void } {
  const g = new THREE.InstancedBufferGeometry(), p: number[] = [], ix: number[] = [], c = Math.cos(TURN), s = Math.sin(TURN), at: number[] = [], size: number[] = [], mid = new THREE.Vector3()
  // a globe, open below and above, where the metal holds it
  for (let i = 0; i <= HIGH; i++) for (let j = 0; j <= ROUND; j++) { const a = Math.PI * (0.13 + (0.74 * i) / HIGH), b = (j / ROUND) * 2 * Math.PI; p.push(Math.sin(a) * Math.cos(b), -Math.cos(a), Math.sin(a) * Math.sin(b)) }
  for (let i = 0; i < HIGH; i++) for (let j = 0; j < ROUND; j++) { const a = i * (ROUND + 1) + j, b = a + ROUND + 1; ix.push(a, b, a + 1, a + 1, b, b + 1) }
  for (const [x, y, z, w, h, lit] of GLASSES) { at.push(x * c - z * s, y, x * s + z * c, lit); size.push(w, h); mid.add(new THREE.Vector3(x * c - z * s, y, x * s + z * c).divideScalar(GLASSES.length)) }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(at), 4)); g.setAttribute('size', new THREE.InstancedBufferAttribute(new Float32Array(size), 2)); g.instanceCount = GLASSES.length; g.boundingSphere = new THREE.Sphere(mid, 2)
  const m = raw(VS, FS, u, { defines: u.uDisc ? { DISC: '' } : {}, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }), mesh = new THREE.Mesh(g, m)
  mesh.name = 'stall glass'; mesh.renderOrder = 9; mesh.matrixAutoUpdate = false
  return { mesh, show: (eye, on) => { mesh.visible = on && eye.distanceTo(mid) < SIGHT } }
}
/** For the tests. */
export const GLASS = { all: GLASSES, triangles: ROUND * HIGH * 2 * GLASSES.length }
