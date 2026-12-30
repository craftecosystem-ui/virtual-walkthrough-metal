import * as THREE from 'three'
import { GIVE, HEAD, raw } from './glsl'
import { HIGH, type End, type Sheet } from './shut'

/** The closet behind the leaves shows through the slits beside them and must not shine there. */
export const BEHIND = 0.2
const VS = `${HEAD}in vec3 position,normal;in vec2 uv;uniform mat4 modelMatrix,viewMatrix,projectionMatrix;out vec3 vP,vN;out vec2 vUv;void main(){vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;vN=mat3(modelMatrix)*normal;vUv=uv;gl_Position=projectionMatrix*viewMatrix*p;}`
/** The metal at a point `P` with the direction `n`, `p` in metres across the door and up. */
const METAL = `${GIVE}uniform vec3 uLamp,cameraPosition;uniform float uKeep;vec3 lamp;
float at(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float cloud(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(at(i),at(i+vec2(1,0)),f.x),mix(at(i+vec2(0,1)),at(i+1.),f.x),f.y);}
vec3 metal(vec3 P,vec3 n,vec2 p){
vec3 v=normalize(cameraPosition-P),l=lamp-P;float d=dot(l,l);l=normalize(l);vec3 h=normalize(l+v),r=reflect(-v,n);p+=9.;
float m=.28*cloud(p*2.3)+.30*cloud(p*9.1)+.24*cloud(p*31.)+.18*cloud(p*vec2(140.,9.)),a=mix(.42,.30,m),nl=max(dot(n,l),0.),nh=max(dot(n,h),0.),q=nh*nh*(a*a-1.)+1.,shine=a*a/(3.1416*q*q)*.25;
vec3 bronze=mix(vec3(.36,.215,.10),vec3(.62,.40,.195),smoothstep(.25,.75,m)),room=mix(vec3(.046,.030,.018),vec3(.115,.077,.046),smoothstep(-.5,.9,r.y));
return give(uKeep*bronze*(room+vec3(1.,.76,.50)*nl*(.9*shine/(d+.4)+.36/(d+1.4)))).rgb;}
`
const FS = `${HEAD}${METAL}in vec3 vP,vN;in vec2 vUv;out vec4 o;void main(){lamp=uLamp;o=vec4(metal(vP,normalize(vN),vUv),1.);}`
/* The plate before a room that is still coming is flat: its two leaves, their frames and sunken panels, are only drawn on it, in the measures of the real ones. */
const PLATE_VS = `${HEAD}in vec3 position;uniform mat4 modelMatrix,viewMatrix,projectionMatrix;out vec3 vP;void main(){vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`
const PLATE_FS = `${HEAD}${METAL}uniform vec3 uAt,uOut,uTone;uniform vec2 uSize;uniform float uDusk,uFace;in vec3 vP;out vec4 o;
void main(){
lamp=uLamp;vec3 side=vec3(-uOut.z,0.,uOut.x),n=-uOut;float x=dot(vP-uAt,side),X=abs(x),y=vP.y-uAt.y;
vec4 b=y<1.15?vec4(.2,uSize.x-.2,.2,1.05):vec4(.2,uSize.x-.2,1.25,uSize.y-.2);vec4 e=vec4(X-b.x,b.y-X,y-b.z,b.w-y);float k=min(min(e.x,e.y),min(e.z,e.w));
if(k>0.&&k<.07){vec3 t=k==e.x?side*sign(x):k==e.y?-side*sign(x):k==e.z?vec3(0,1,0):vec3(0,-1,0);n=normalize(n*.814+t*.581);}
float w=max(fwidth(x),1e-4),slit=smoothstep(.006-w,.006+w,X);
o=vec4(mix(uTone,metal(vP,n,vec2(x,y))*mix(.15,1.,slit),uFace)*uDusk,uDusk);}`
/* The band beside such a plate goes round the bell: the same leaves, one after the other. */
const BAND_VS = `${HEAD}in vec3 position,normal;in vec2 uv;uniform mat4 modelMatrix,viewMatrix,projectionMatrix;out vec3 vP,vN;out vec2 vUv;void main(){vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;vN=mat3(modelMatrix)*normal;vUv=uv;gl_Position=projectionMatrix*viewMatrix*p;}`
const BAND_FS = `${HEAD}${METAL}uniform vec3 uTone;uniform vec2 uSize;uniform float uDusk,uFace,uOwn;in vec3 vP,vN;in vec2 vUv;out vec4 o;
void main(){
vec3 n=normalize(vN),side=normalize(dFdx(vP)*dFdx(vUv.x)+dFdy(vP)*dFdy(vUv.x)+1e-6);side=normalize(vec3(side.x,0.,side.z)+1e-6);float leaf=floor(vUv.x/uSize.x),X=vUv.x-leaf*uSize.x,y=vUv.y;lamp=uOwn>0.?vP+n*.9+side*(uSize.x*.5-X)+vec3(0.,uSize.y*.92-y,0.):uLamp;
vec4 b=y<1.15?vec4(.2,uSize.x-.2,.2,1.05):vec4(.2,uSize.x-.2,1.25,uSize.y-.2);vec4 e=vec4(X-b.x,b.y-X,y-b.z,b.w-y);float k=min(min(e.x,e.y),min(e.z,e.w));
if(k>0.&&k<.07){vec3 t=k==e.x?side:k==e.y?-side:k==e.z?vec3(0,1,0):vec3(0,-1,0);n=normalize(n*.814+t*.581);}
float w=max(fwidth(vUv.x),1e-4),slit=smoothstep(.006-w,.006+w,min(X,uSize.x-X));
o=vec4(mix(uTone,metal(vP,n,vec2(vUv.x+3.,y))*mix(.15,1.,slit),uFace)*uDusk,uDusk);}`
const hung = ({ at, out, high = HIGH }: End, floor: number) => new THREE.Vector3(at[0] - out[0] * 0.9, floor + high * 0.92, at[1] - out[1] * 0.9)
/** So bright the doors stand that close a bell from within, times those one sees from outside: whoever was set down there looks at them for half a minute, beside a lit wall, and they were nearly black. There each leaf of the band has its own lamp too, for that of the door lies up to twenty metres off. */
const INSIDE = 2
/** In the dark halls less: there they stood at 94, 73 and 103 of 255 before walls of 31, 16 and 7, the brightest thing in the room. With these they are 1 to 1.5 times as bright as the wall over them. */
const DIM: Partial<Record<string, number>> = { iron: 0.8, bronze: 0.55, bidri: 0.22 }
export const insideOf = (bell: string) => DIM[bell] ?? INSIDE
const steady = (expo: { value: number }, expose: number) => ({ get value() { return expo.value / 2 ** expose } }) as THREE.IUniform
/** The bronze of a closed door. It brings its own quiet light: a lamp of its room may hang far off, or none at all, and a door that borrowed the light of the wall beside it was a black hole on some landings. `expo` is the exposure of the room, `expose` the share of it that the room tells for itself; it is taken out again, so that the door is the same in every room. */
export const bronze = (end: End, floor: number, expo: { value: number }, expose: number, keep = 1) => raw(VS, FS, { uLamp: { value: hung(end, floor) }, uKeep: { value: keep }, uExpo: steady(expo, expose) })
/** The same bronze for the plate that stands in a doorway while the room behind it is still on its way. The plate keeps its form, its tone and how it fades. */
export function faced(plate: THREE.Mesh, end: End, floor: number, turned: THREE.Matrix4, expo: { value: number }, expose: number, keep = 1) {
  const m = plate.material as THREE.RawShaderMaterial, [x, z] = end.out, at = plate.geometry.getAttribute('position'), v = new THREE.Vector3(), size = new THREE.Vector2(); for (let i = 0; i < at.count; i++) { v.fromBufferAttribute(at, i).applyMatrix4(turned); size.set(Math.max(size.x, Math.abs((v.z - end.at[1]) * x - (v.x - end.at[0]) * z)), Math.max(size.y, v.y - floor)) }
  size.min(new THREE.Vector2(end.wide / 2 + 0.35, HIGH)); m.vertexShader = PLATE_VS; m.fragmentShader = PLATE_FS
  Object.assign(m.uniforms, { uLamp: { value: hung(end, floor) }, uKeep: { value: keep }, uExpo: steady(expo, expose), uAt: { value: new THREE.Vector3(end.at[0], floor, end.at[1]) }, uOut: { value: new THREE.Vector3(x, 0, z) }, uSize: { value: size }, uFace: { value: 1 } }); return plate
}
/** The same for the band beside it, made by `duskOf` too, whose lamp is that of the door. */
export function banded(band: THREE.Mesh, b: { normal: number[]; across: number[] }, end: End, floor: number, turned: THREE.Matrix4, leaf: { half: number; high: number }, expo: { value: number }, expose: number, keep?: number) {
  const m = band.material as THREE.RawShaderMaterial, g = band.geometry, n = new THREE.BufferAttribute(new Float32Array(b.normal), 3); n.transformDirection(turned.clone().invert()); g.setAttribute('normal', n); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(b.across), 2)); m.vertexShader = BAND_VS; m.fragmentShader = BAND_FS
  Object.assign(m.uniforms, { uLamp: { value: hung(end, floor) }, uKeep: { value: keep ?? 1 }, uOwn: { value: keep ? 1 : 0 }, uExpo: steady(expo, expose), uSize: { value: new THREE.Vector2(leaf.half, leaf.high) }, uFace: { value: 1 } }); return band
}
/** Whoever rides on the gong passes storey after storey: there the gates go softly dark, so that no door flashes by, and the bronze comes back when the gong stands. */
export const face = (now: number, rides: boolean, dt: number, still = false) => { const to = rides ? 0 : 1, step = dt / 0.7; return still || Math.abs(to - now) <= step ? to : now + Math.sign(to - now) * step }
/** Only the plates in the gates do that, which one passes close by. The leaf in a doorway at the back of a hall keeps its bronze: the hall is lit and in full view from the gong, and its doorway was a black hole in the wall until the gong stood or the room behind had come. */
export const faceOf = (now: number, own: { leaf?: unknown }, rides: boolean, dt: number, still = false) => face(now, rides && !own.leaf, dt, still)
export function doorOf(s: Sheet, turned: THREE.Matrix4, material: THREE.Material, name: string): THREE.Mesh {
  const g = new THREE.BufferGeometry(), a = (v: number[], n: number) => new THREE.BufferAttribute(new Float32Array(v), n); g.setAttribute('position', a(s.position, 3)); g.setAttribute('normal', a(s.normal, 3)); g.setAttribute('uv', a(s.uv, 2)); g.setIndex(s.index); g.applyMatrix4(turned); g.computeBoundingSphere()
  const m = new THREE.Mesh(g, material); m.name = name; m.renderOrder = 2; return m
}
