import * as THREE from 'three'
import { graded } from '../sutradhar/light'
import { setting } from '../sutradhar/lines'
import { bytes } from './again'
import { HEAD } from './glsl'
import type { Tier } from './state'

const VS = `${HEAD}in vec3 position;out vec2 q;void main(){q=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`
const FS = `${HEAD}in vec2 q;out vec4 o;`
const BRIGHT = `${FS}uniform sampler2D uT;uniform vec2 uPx;uniform float uFirst;vec3 get(vec2 k){vec3 c=texture(uT,k).rgb;return uFirst>0.?min(c/max(1.-max(c.r,max(c.g,c.b)),.004),vec3(60.)):c;}
void main(){vec3 a=get(q)*4.;a+=get(q+uPx*vec2(-1.,-1.))+get(q+uPx*vec2(1.,-1.))+get(q+uPx*vec2(-1.,1.))+get(q+uPx*vec2(1.,1.));o=vec4(a/8.,1.);}`
const SPREAD = `${FS}uniform sampler2D uT;uniform vec2 uPx;void main(){vec3 a=texture(uT,q+uPx*vec2(-2.,0.)).rgb+texture(uT,q+uPx*vec2(2.,0.)).rgb+texture(uT,q+uPx*vec2(0.,2.)).rgb+texture(uT,q+uPx*vec2(0.,-2.)).rgb;
a+=2.*(texture(uT,q+uPx*vec2(-1.,1.)).rgb+texture(uT,q+uPx*vec2(1.,1.)).rgb+texture(uT,q+uPx*vec2(1.,-1.)).rgb+texture(uT,q+uPx*vec2(-1.,-1.)).rgb);o=vec4(a/12.,.6);}`
export const FILM = `${FS}uniform sampler2D uC;uniform sampler2D uB;uniform sampler3D uFilm;uniform float uBloom;uniform float uEdge;uniform float uFade;uniform vec2 uPx;uniform vec3 uWB;
void main(){vec3 c=texture(uC,q).rgb;c/=max(1.-max(c.r,max(c.g,c.b)),.0008);c=mix(c,texture(uB,q).rgb,uBloom)*uWB;vec2 k=(q-.5)*vec2(uPx.y/uPx.x,1.);c*=1.-uEdge*dot(k,k);
vec3 d=texture(uFilm,(clamp((log2(max(c,vec3(1e-6)))+12.)/21.,0.,1.)*47.+.5)/48.).rgb;ivec2 p=ivec2(gl_FragCoord.xy);float g=fract(52.9829189*fract(dot(vec2(p&255),vec2(.06711056,.00583715))))-.5;o=vec4(d*uFade+g/255.,1.);}`
export const FILM_AT = '/film/evening.00354996.bin'

export class Post {
  /** Only its colours are read afterwards. Its depth serves while it is drawn, and joining that too would cost time for nobody. */
  readonly scene: THREE.WebGLRenderTarget
  private glow: THREE.WebGLRenderTarget[] = []
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private quad: THREE.Mesh
  private s = new THREE.Scene()
  private bright: THREE.RawShaderMaterial
  private spread: THREE.RawShaderMaterial
  private film: THREE.RawShaderMaterial
  private table: THREE.Data3DTexture
  snap = true
  settled = false
  fade = 1
  shut = 1
  lid = 1
  lens = 1
  wet = new THREE.Vector2(0, 99)
  wb = new THREE.Vector3(1, 1, 1)
  constructor(private gl: THREE.WebGLRenderer, quality: Tier, public samples = 4) {
    const T = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false } as const
    this.scene = new THREE.WebGLRenderTarget(4, 4, { ...T, depthBuffer: true, resolveDepthBuffer: false, samples })
    for (let i = 0; i < 6; i++) this.glow.push(new THREE.WebGLRenderTarget(4, 4, T))
    const grey = new Uint8Array(48 ** 3 * 4), of = (k: number) => { const c = 2 ** ((k / 47) * 21 - 12), d = c / (c + 0.32); return Math.round(255 * Math.pow(d, 0.62)) }
    for (let b = 0, i = 0; b < 48; b++) for (let g = 0; g < 48; g++) for (let r = 0; r < 48; r++, i += 4) { grey[i] = of(r); grey[i + 1] = of(g); grey[i + 2] = of(b); grey[i + 3] = 255 }
    this.table = new THREE.Data3DTexture(grey, 48, 48, 48); this.table.minFilter = this.table.magFilter = THREE.LinearFilter; this.table.needsUpdate = true
    const mk = (fragmentShader: string, u: Record<string, unknown>, o: THREE.ShaderMaterialParameters = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader, depthTest: false, depthWrite: false, uniforms: Object.fromEntries(Object.entries(u).map(([k, value]) => [k, { value }])), ...o }), px = () => new THREE.Vector2()
    this.bright = mk(BRIGHT, { uT: null, uPx: px(), uFirst: 0 })
    this.spread = mk(SPREAD, { uT: null, uPx: px() }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor })
    this.film = mk(graded(FILM, quality), { uC: null, uB: null, uFilm: this.table, uBloom: 0.012 * setting('quality', 'glow', { quality }), uEdge: 0.12, uFade: 1, uPx: px(), uWB: this.wb })
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); this.quad = new THREE.Mesh(g, this.film); this.quad.frustumCulled = false; this.s.add(this.quad)
  }
  async develop() {
    const b = new Uint8Array(await bytes(FILM_AT)); if (b.length !== 48 ** 3 * 4) throw new Error('film size')
    this.table.image.data = b; this.table.needsUpdate = true
  }
  /** Bytes of the pictures one looks through: the picture itself with its samples and their depth, and the glow. */
  get weight() { const { width: w, height: h } = this.scene, k = this.samples > 0 ? this.samples : 0; return w * h * (8 + 4 + k * 12) + this.glow.reduce((n, g) => n + g.width * g.height * 8, 0) }
  size(w: number, h: number) { const r = (x: number) => Math.max(4, Math.round(x)); w = r(w); h = r(h); this.scene.setSize(w, h); this.glow.forEach((m, i) => m.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1)))) }
  private draw(m: THREE.RawShaderMaterial, to: THREE.WebGLRenderTarget | null) { this.quad.material = m; this.gl.setRenderTarget(to); this.gl.render(this.s, this.cam) }
  run(to: THREE.WebGLRenderTarget | null = null, still: THREE.Texture | null = null) {
    const { bright, spread, film, glow, gl } = this, was = gl.autoClear, pic = still ?? this.scene.texture; let src: THREE.Texture = pic, w = this.scene.width, h = this.scene.height; gl.autoClear = false
    glow.forEach((m, i) => { bright.uniforms.uT.value = src; bright.uniforms.uFirst.value = i ? 0 : 1; bright.uniforms.uPx.value.set(1 / w, 1 / h); this.draw(bright, m); src = m.texture; w = m.width; h = m.height })
    for (let i = glow.length - 2; i >= 0; i--) { const up = glow[i + 1]; spread.uniforms.uT.value = up.texture; spread.uniforms.uPx.value.set(1 / up.width, 1 / up.height); this.draw(spread, glow[i]) }
    const f = film.uniforms; f.uC.value = pic; f.uB.value = glow[0].texture; f.uFade.value = this.fade * this.lid * this.shut; f.uEdge.value = 0.12 * this.lens; f.uPx.value.set(1 / this.scene.width, 1 / this.scene.height); this.draw(film, to); gl.autoClear = was
  }
  dispose() { for (const t of [this.scene, ...this.glow]) t.dispose(); this.table.dispose(); for (const m of [this.bright, this.spread, this.film]) m.dispose(); this.quad.geometry.dispose() }
}
