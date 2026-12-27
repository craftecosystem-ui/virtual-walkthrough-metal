import * as THREE from 'three'
import { GIVE, HEAD, raw } from './glsl'
import { HIGH, type End, type Sheet } from './shut'

/** The closet behind the leaves shows through the slits beside them and must not shine there. */
export const BEHIND = 0.2
const VS = `${HEAD}in vec3 position,normal;in vec2 uv;uniform mat4 modelMatrix,viewMatrix,projectionMatrix;out vec3 vP,vN;out vec2 vUv;void main(){vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;vN=mat3(modelMatrix)*normal;vUv=uv;gl_Position=projectionMatrix*viewMatrix*p;}`
const FS = `${HEAD}${GIVE}uniform vec3 uLamp,cameraPosition;uniform float uKeep;in vec3 vP,vN;in vec2 vUv;out vec4 o;
float at(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float cloud(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(at(i),at(i+vec2(1,0)),f.x),mix(at(i+vec2(0,1)),at(i+1.),f.x),f.y);}
void main(){
vec3 n=normalize(vN),v=normalize(cameraPosition-vP),l=uLamp-vP;float d=dot(l,l);l=normalize(l);vec3 h=normalize(l+v),r=reflect(-v,n);
float m=.5*cloud(vUv*2.3)+.3*cloud(vUv*7.1)+.2*cloud(vUv*23.),a=mix(.42,.30,m),nl=max(dot(n,l),0.),nh=max(dot(n,h),0.),q=nh*nh*(a*a-1.)+1.,shine=a*a/(3.1416*q*q)*.25;
vec3 metal=mix(vec3(.27,.155,.07),vec3(.64,.41,.20),smoothstep(.2,.8,m)),room=mix(vec3(.030,.020,.012),vec3(.105,.070,.042),smoothstep(-.5,.9,r.y));
o=give(uKeep*metal*(room+vec3(1.,.76,.50)*nl/(d+.4)*(.9*shine+.22)));}`
/** The bronze of a closed door. It brings its own quiet light: a lamp of its room may hang far off, or none at all, and a door that borrowed the light of the wall beside it was a black hole on some landings. `expo` is the exposure of the room, `expose` the share of it that the room tells for itself; it is taken out again, so that the door is the same in every room. */
export function bronze({ at, out, high = HIGH }: End, floor: number, expo: { value: number }, expose: number, keep = 1) {
  const lamp = new THREE.Vector3(at[0] - out[0] * 0.9, floor + high * 0.92, at[1] - out[1] * 0.9)
  return raw(VS, FS, { uLamp: { value: lamp }, uKeep: { value: keep }, uExpo: { get value() { return expo.value / 2 ** expose } } as THREE.IUniform })
}
export function doorOf(s: Sheet, turned: THREE.Matrix4, material: THREE.Material, name: string): THREE.Mesh {
  const g = new THREE.BufferGeometry(), a = (v: number[], n: number) => new THREE.BufferAttribute(new Float32Array(v), n); g.setAttribute('position', a(s.position, 3)); g.setAttribute('normal', a(s.normal, 3)); g.setAttribute('uv', a(s.uv, 2)); g.setIndex(s.index); g.applyMatrix4(turned); g.computeBoundingSphere()
  const m = new THREE.Mesh(g, material); m.name = name; m.renderOrder = 2; return m
}
