import * as THREE from 'three'
import type { Uniforms } from './glsl'
import type { Tier } from './state'

/** How large the mirrored picture is beside the picture itself. Without one, a polished floor shows the panorama of its room. */
export const SHARE: Record<Tier, number> = { low: 0, medium: 1 / 3, high: 1 / 2 }
export const LAYER = 5
/** What the plate of the gong mirrors: the storeys of the shaft and nothing else, for it rides past all of them. */
export const RIDES = 6
/** What begins above this height is shown well enough by the panorama and is not drawn a second time. */
export const HIGH = 3.5
/** `across`: points on a rough floor in the open air, from where its lamps are merged into a few. `high`: up to where things begin that are drawn a second time. `from`: the first step of quality that draws them. `panes`: the first and the last of the room's wide lamps whose gleam the floor reckons from their true shape; it gets no other gleam of them. `open`: the sky stands low about the floor, so it is mirrored too, and with it the whole room, or the sky would show where the room is left out: the middle of the round floor and how far off its fence stands. */
export interface Polished { skins: string[]; y: number; high?: number; from?: 'medium' | 'high'; across?: [number, number, number][]; open?: [number, number, number]; /** Its skins gleam only of the lamps in the list of a place (`named` of a cover), on every step of quality. */ named?: true; panes?: [number, number]; seen?: string; /** The room's wide lamps stand in the mirrored picture with their true shape and brightness, and the floor gets no other gleam of a lamp. For a smooth floor under hundreds of lamps: it mirrors those across the hall, which no list for a place holds. */ lamps?: true; /** It rides with the gong: `y` is its height above the gong, and it mirrors only the shaft. */ rides?: true; /** Where its room holds it, when that is not where it is in the museum. */ held?: number }
export const mirrors = (tier: Tier, p?: Polished): p is Polished => !!p && SHARE[tier] > 0 && (p.from !== 'high' || tier === 'high')
/** Whether a packed room is drawn into the mirror of a floor that is not its own: only a room with a polished floor of its own is. */
export const reflected = (tier: Tier, room?: Polished) => mirrors(tier, room) && !room.rides
/** So high above a polished floor nobody looks into it any more. */
const ABOVE = 6
export const POLISH = `
uniform sampler2D uBelow;uniform vec4 uBelowAt;uniform float uBelowTall;uniform vec4 uBelowOpen;
vec3 polished(vec3 L,float rough,float nv,vec3 N,vec3 p,vec3 eye){float y=p.y;
  if(uBelowAt.z<=0.||N.y<.99||abs(y-uBelowAt.w)>.03)return L;
  vec2 at=gl_FragCoord.xy*uBelowAt.xy;at.x=1.-at.x;float near=1.,a=rough*rough*uBelowTall,h=float(textureSize(uBelow,0).y),all=0.;vec3 sum=vec3(0.);const float K[7]=float[7](-1.66,-.70,-.30,0.,.30,.70,1.66);
  if(uBelowOpen.z>0.){vec2 go=p.xz-eye.xz;float s=length(go);go/=max(s,1e-3);vec2 m=p.xz-uBelowOpen.xy;float b=dot(m,go),off=max(sqrt(max(b*b-dot(m,m)+uBelowOpen.z*uBelowOpen.z,0.))-b,0.);near=off/max(s+off,1e-3);}
#ifdef TWO
  /* What stands on the plate is as sharp in it as it is near: the pillar of the gong at once, the wall far behind it only by its share of the way. */
  if(uMix>=0.){vec3 go=p-eye;float s=length(go),off=way(p,reflect(go/max(s,1e-3),vec3(0.,1.,0.)));a*=off/max(s+off,1e-3);}
#endif
  for(int i=0;i<7;i++){vec2 q=at+vec2(0.,K[i]*a*near);if(uBelowOpen.z>0.&&at.y+K[i]*a>uBelowOpen.w){all+=1.;continue;}float in_=smoothstep(-.02,.02,q.y)*(1.-smoothstep(.98,1.02,q.y));vec4 b=textureLod(uBelow,q,log2(max(h*a*max(.3+.4*abs(K[i]),1.2*nv),1.)));sum+=b.rgb*in_;all+=b.a*in_;}
  return L*(1.-all/7.)+sum/(7.*max(uExpo,1e-5));
}
`
/** The mirrored picture in true light, before its smaller steps are made: a lamp that fills a hundredth of a blur is as strong there as it is. */
export const OPENED = `precision highp float;uniform sampler2D uFrom;out vec4 o;
void main(){vec4 b=texelFetch(uFrom,ivec2(gl_FragCoord.xy),0);float k=clamp(b.a,0.,1.);if(k<.002){o=vec4(0.);return;}vec3 c=clamp(b.rgb/b.a,0.,.985);o=vec4(c/(1.-max(c.r,max(c.g,c.b)))*k,k);}`
/** The camera under the floor: the picture of its side comes out turned left to right, so that every face keeps its front. */
export function below(eye: THREE.PerspectiveCamera, y: number, to: THREE.PerspectiveCamera) {
  to.matrixAutoUpdate = to.matrixWorldAutoUpdate = false; to.near = eye.near; to.far = eye.far
  to.matrixWorld.makeScale(1, -1, 1).setPosition(0, 2 * y, 0).multiply(eye.matrixWorld).multiply(new THREE.Matrix4().makeScale(-1, 1, 1)); to.matrixWorldInverse.copy(to.matrixWorld).invert(); to.projectionMatrix.copy(eye.projectionMatrix)
  const p = new THREE.Plane(new THREE.Vector3(0, 1, 0), -y).applyMatrix4(to.matrixWorldInverse), m = to.projectionMatrix.elements, clip = new THREE.Vector4(p.normal.x, p.normal.y, p.normal.z, p.constant), q = new THREE.Vector4((Math.sign(clip.x) + m[8]) / m[0], (Math.sign(clip.y) + m[9]) / m[5], -1, (1 + m[10]) / m[14])
  clip.multiplyScalar(2 / clip.dot(q)); m[2] = clip.x; m[6] = clip.y; m[10] = clip.z + 1; m[14] = clip.w; to.projectionMatrixInverse.copy(to.projectionMatrix).invert(); return to
}

export class Polish {
  private to: THREE.WebGLRenderTarget | null = null
  private drawn: THREE.WebGLRenderTarget | null = null
  private open = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { uFrom: { value: null } }, vertexShader: 'in vec3 position;void main(){gl_Position=vec4(position,1.);}', fragmentShader: OPENED })
  private sheet = new THREE.Scene()
  private flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private none = new THREE.DataTexture(new Uint8Array(4), 1, 1)
  private cam = new THREE.PerspectiveCamera()
  readonly own: Uniforms
  constructor(private gl: THREE.WebGLRenderer, readonly tier: Tier) { this.none.needsUpdate = true; this.own = { uBelow: { value: this.none }, uBelowAt: { value: new THREE.Vector4() }, uBelowTall: { value: 1 }, uBelowOpen: { value: new THREE.Vector4() } }; this.cam.layers.set(LAYER)
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const m = new THREE.Mesh(g, this.open); m.frustumCulled = false; this.sheet.add(m)
  }
  rest() { (this.own.uBelowAt.value as THREE.Vector4).z = 0 }
  draw(scene: THREE.Scene, eye: THREE.PerspectiveCamera, { y, open, rides, held = y }: Polished, w: number, h: number) {
    eye.updateMatrixWorld(); const up = new THREE.Vector3().setFromMatrixPosition(eye.matrixWorld).y - y; if (up < 0.05 || up > ABOVE) { this.rest(); return }
    const { gl } = this, W = Math.max(4, Math.round(w * SHARE[this.tier])), H = Math.max(4, Math.round(h * SHARE[this.tier])), was = gl.getClearColor(new THREE.Color()), a = gl.getClearAlpha(), back = scene.background
    this.to ??= new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); this.to.setSize(W, H)
    this.drawn ??= new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.drawn.setSize(W, H)
    this.own.uBelow.value = this.none; this.rest(); this.cam.layers.set(rides ? RIDES : LAYER); below(eye, y, this.cam); scene.background = null; gl.setClearColor(0, 0); gl.setRenderTarget(this.drawn); gl.clear(); gl.render(scene, this.cam); this.open.uniforms.uFrom.value = this.drawn.texture; gl.setRenderTarget(this.to); gl.render(this.sheet, this.flat); gl.setRenderTarget(null); gl.setClearColor(was, a); scene.background = back
    this.own.uBelow.value = this.to.texture; (this.own.uBelowAt.value as THREE.Vector4).set(1 / w, 1 / h, 1, held); const tall = (this.own.uBelowTall.value = eye.projectionMatrix.elements[5]) as number, e = eye.matrixWorld.elements; (this.own.uBelowOpen.value as THREE.Vector4).set(...(open ?? [0, 0, 0]), 0.5 + (0.5 * tall * e[9]) / Math.max(e[5], 1e-3))
  }
  dispose() { this.to?.dispose(); this.drawn?.dispose(); this.open.dispose(); this.sheet.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); this.none.dispose() }
}
