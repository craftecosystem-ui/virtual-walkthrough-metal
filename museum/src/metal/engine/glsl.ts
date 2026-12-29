import * as THREE from 'three'
import { AIR, HOURS } from './hours'
import { GREY, THICK, WEATHER } from './wet'

export type Uniforms = Record<string, THREE.IUniform>
export const HEAD = 'precision highp float;precision highp int;precision highp sampler2D;precision highp samplerCube;precision highp sampler2DArray;precision highp sampler3D;\n'
/** The upper bound: one point without end, or that is no number, would spread through the glow as a dark patch. */
/** `uRival`: how much this place gives way to a dark hall in which the visitor stands (see thrown.ts); nothing where it is not set. */
export const GIVE = 'uniform float uExpo;uniform float uRival;\nvec3 squeeze(vec3 c){return c/(1.+max(c.r,max(c.g,c.b)));}\nvec4 give(vec3 c){return vec4(squeeze(min(max(c*uExpo,vec3(0.)),vec3(6e4))*mix(vec3(1.),vec3(.44,.5,.6),uRival)),1.);}\n'
/** What only adds light covers no more than it shines. On the screen that changes nothing; in the picture a floor mirrors, a dark corner of a flame's square would else hide the room behind it. */
export const ONLY = 'vec4 only(vec4 l){return vec4(l.rgb,min(1.25*sqrt(max(l.r,max(l.g,l.b))),1.));}\n'
/** By day the air is clear: so much of the evening's haze is gone. Lit by the sun it would lie as a pale veil on the enamel and the copper of the bell. */
const CLEAR_DAY = '.85'
/** The evening air over the open bridge: thicker toward the valley, warm toward the sun and blue away from it. `e` is the eye. */
export const HAZE = `
${HOURS}${WEATHER}${AIR}${GREY}vec3 hazed(vec3 c,vec3 p,vec3 e){vec3 d=p-e;float l=length(d),x=max(d.y/24.,-2.2),m=abs(x)<.02?1.:(1.-exp(-x))/x,k=1.-exp(-min(l,2500.)*(.00045+.0013*exp(-(e.y+22.)/24.)*m)),s=smoothstep(-.6,1.,dot(d.xz/max(l,1e-3),vec2(-.9272,-.3746)));vec3 a_=airAt(mix(vec3(.105,.118,.178),vec3(.50,.285,.185),s),d.xz/max(l,1e-3));if(uHours.y>0.)k*=1.-${CLEAR_DAY}*uHours.y;${THICK}return mix(c,a_,k);}
`
/** What a material does not name keeps the value the last material of the same program left there, so each that gives way has a `uRival` of its own: nothing, unless it is told. */
export const raw = (vertexShader: string, fragmentShader: string, uniforms: Uniforms, o: THREE.ShaderMaterialParameters = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader, fragmentShader, uniforms: fragmentShader.includes('uRival') ? { uRival: { value: 0 }, ...uniforms } : uniforms, ...o })
export function firstCorner(gl: THREE.WebGLRenderer) {
  const c = gl.getContext() as WebGL2RenderingContext, x = c.getExtension('WEBGL_provoking_vertex') as { FIRST_VERTEX_CONVENTION_WEBGL: number; provokingVertexWEBGL(mode: number): void } | null
  x?.provokingVertexWEBGL(x.FIRST_VERTEX_CONVENTION_WEBGL)
}
