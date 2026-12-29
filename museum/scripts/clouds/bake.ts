/** The far clouds, crossed in hundreds of steps. Runs in the page that bake.mjs opens. */
import * as THREE from 'three'
import { FAR, FINE, GOLD_AT, NOISE } from '../../src/metal/engine/clouds'
import { HEAD, raw } from '../../src/metal/engine/glsl'
import { DAY_AT, MOON_AT } from '../../src/metal/engine/hours'
declare global { interface Window { begin(kind: 'fair' | 'storm'): void; strip(x: number, w: number): string } }
const WIDE = 24000, N = 768, F = 64, EYE = 30, n = (x: number) => { const s = String(+x.toFixed(6)); return /[.e]/.test(s) ? s : `${s}.` }, v = (a: readonly number[]) => `vec3(${a.map(n).join(',')})`
const VS = `${HEAD}in vec3 position;out vec2 q;void main(){q=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`
/** Heaps, and between which heights they stand, metres. A cloud is where the ground plan rises over a sill, and the sill rises with the height: so it narrows upward and has no flat end. */
const KINDS = {
  fair: { low: 900, high: 3300, deep: 112, near: [5000, 8200], free: true, shape: `float where=.5+soft(f*5.+vec3(.3,.6,.5),5.)*.55+soft(f*12.+vec3(.1,.7,.5),12.)*.85+soft(f*26.+.5,26.)*.42,h=uH-.02-.10*clamp(.5+soft(f*7.+.4,7.)*1.3,0.,1.);
float over=(where-(.612+.36*pow(max(h,0.),.80)+.55*smoothstep(.55,1.,h)))*4.2,b=heap(p*17.+.2,17.)*.34+heap(p*37.,37.)*.32+heap(p*79.+.3,79.)*.21+heap(p*160.+.6,160.)*.13,fray=soft(p*90.,90.)+.6*soft(p*170.,170.);
float body=over+(b-.64)*2.3*smoothstep(-.9,.25,over)*(.45+.55*smoothstep(0.,.16,h))-1.5*smoothstep(.075,-.02,h+.07*fray)-6.*smoothstep(.84,.98,h);` },
  storm: { low: 700, high: 6200, deep: 144, near: [9000, 12500], free: false, shape: `float h=uH;vec3 g=f+vec3(.030,.018,0.)*smoothstep(.62,1.,h);float broad=.5+soft(f*2.+vec3(.3,.6,.5),2.)*.55+soft(f*5.+vec3(.1,.7,.5),5.)*.80,where=broad+soft(f*13.+.5,13.)*.30,lee=.5+soft(g*2.+vec3(.3,.6,.5),2.)*.55+soft(g*5.+vec3(.1,.7,.5),5.)*.80;
float stem=(where-(.585+.19*smoothstep(0.,.80,h)))*4.4,b=heap(p*13.+.2,13.)*.40+heap(p*31.,31.)*.32+heap(p*73.+.3,73.)*.18+heap(p*151.+.6,151.)*.10,fray=soft(p*60.,60.)+.6*soft(p*140.,140.);
float up=smoothstep(.76,.88,h),cap=(lee-(.80-.17*smoothstep(.78,.89,h)))*4.4+soft(vec3(g.xy*30.,p.z*190.),30.)*.8-70.*max(h-.93,0.)-2.4*smoothstep(.85,.77,h);/* the anvil: the tower strikes the roof of the weather and runs out with the wind, drawn into fibres */
float body=max(stem+(b-.64)*3.1*smoothstep(-1.1,.25,stem)*(1.-.7*up)-6.*smoothstep(.88,.97,h),cap);
float deck=-1.;for(int k=0;k<2;k++){float at=.07+.10*float(k)+.04*soft(f*5.+float(k)*.7,5.);deck=max(deck,-.10+soft(vec3(p.xy*7.,float(k)+.5),7.)*2.6+fray*.5-abs(h-at)*(50.+20.*float(k)));}/* shelves of low cloud before and between them */
body=max(body,min(deck,.35))-1.5*smoothstep(.03,-.01,h+.03*fray);` },
} as const
const ways = (k: keyof typeof KINDS) => { const { low: LOW, high: HIGH, deep: D, near, shape, free } = KINDS[k], TALL = HIGH - LOW; return { D, SHAPE: `${HEAD}in vec2 q;out vec4 o;uniform float uH;${NOISE}
void main(){vec3 p=vec3(q,uH*${n(TALL / WIDE)}),f=vec3(q,.0);${shape}o=vec4(clamp(.5+body*.32,0.,1.));}`, LIGHT: `${HEAD}in vec2 q;out vec4 o;uniform float uH;uniform sampler3D uS;
float lit(vec3 at,vec3 to){float t=0.,s=26.,w=0.;for(int i=0;i<20;i++){t+=s;vec3 p=at+to*t;if(p.z>${n(TALL)})break;w+=clamp((textureLod(uS,vec3(p.xy/${n(WIDE)},p.z/${n(TALL)}),0.).r-.5)*9.,0.,1.)*s;s*=1.22;}w*=.010;return .70*exp(-w)+.21*exp(-w*.30)+.09*exp(-w*.07);}
void main(){vec3 at=vec3(q*${n(WIDE)},uH*${n(TALL)});o=vec4(textureLod(uS,vec3(q,uH),0.).r,lit(at,${v([GOLD_AT[0], GOLD_AT[2], GOLD_AT[1]])}),lit(at,${v([DAY_AT[0], DAY_AT[2], DAY_AT[1]])}),lit(at,${v([MOON_AT[0], MOON_AT[2], MOON_AT[1]])}));}`, VIEW: `${HEAD}in vec2 q;out vec4 o;uniform vec2 uPart;uniform sampler3D uV;uniform sampler3D uF;
float off(float az,float at){return abs(mod(az-at+540.,360.)-180.);}
void main(){float az=(uPart.x+q.x*uPart.y)*6.2831853,e=q.y*${n(FAR.up)};vec3 d=vec3(sin(az)*cos(e),max(sin(e),.004),-cos(az)*cos(e));
/* the low glow of the evening's sun and the disc of the moon stay free, however far the ring turns */
float deg=degrees(az),sun=1.-smoothstep(13.,25.,off(deg,292.)),moon=1.-smoothstep(17.,29.,off(deg,332.));
float t=${n(LOW - EYE)}/d.y,end=min(${n(HIGH - EYE)}/d.y,${free ? '42000.' : '25000.'}),thr=1.;vec3 sum=vec3(0.);
for(int i=0;i<1100;i++){if(t>end||thr<.004)break;vec3 p=d*t;float h=(p.y+${n(EYE - LOW)})/${n(TALL)},flat_=length(p.xz);vec4 b=textureLod(uV,vec3(p.x/${n(WIDE)},p.z/${n(WIDE)},h),0.);
float m=(b.r-.5)/.32-3.2*(1.-smoothstep(${n(near[0])},${n(near[1])},flat_))-3.2*smoothstep(${free ? '19.,29.' : '27.,36.'},degrees(e))${free ? '-1.7*sun-1.7*moon*smoothstep(12.,17.,degrees(e))' : ''},step_=clamp(t*.0034,9.,60.);
if(m>-.35){float k=textureLod(uF,p.xzy/620.,0.).r*.60+textureLod(uF,p.xzy/171.,0.).r*.28+textureLod(uF,p.xzy/53.,0.).r*.12;m-=(.60-k)*1.05*(1.-smoothstep(.5,1.4,m));
if(m>0.){float a=1.-exp(-min(m*3.2,1.)*.021*step_);sum+=thr*a*b.gba*${free ? '(.90+.24*k)' : '(.94+.16*k)'};thr*=1.-a;}}else step_*=clamp(-m*3.,1.,3.);
t+=step_;}
float w=1.-thr;o=vec4(sqrt(clamp(sum,0.,1.)),w);}` } }
let gl: THREE.WebGLRenderer, view: THREE.RawShaderMaterial
const s = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; s.add(quad)
const draw = (m: THREE.RawShaderMaterial, t: THREE.WebGLRenderTarget | null, k = 0) => { quad.material = m; gl.setRenderTarget(t, k); gl.render(s, cam) }
window.begin = (kind) => {
  const { D, SHAPE, LIGHT, VIEW } = ways(kind)
  gl = new THREE.WebGLRenderer({ preserveDrawingBuffer: true, alpha: true, premultipliedAlpha: false }); gl.outputColorSpace = THREE.LinearSRGBColorSpace; gl.debug.checkShaderErrors = true
  const block = (w: number, d: number) => { const t = new THREE.WebGL3DRenderTarget(w, w, d, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, type: THREE.UnsignedByteType }); t.texture.wrapS = t.texture.wrapT = THREE.RepeatWrapping; t.texture.wrapR = w === d ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; return t }
  const mk = (fs: string, u: Record<string, THREE.IUniform>) => raw(VS, fs, u, { depthTest: false, depthWrite: false, blending: THREE.NoBlending }), fill = (t: THREE.WebGL3DRenderTarget, m: THREE.RawShaderMaterial) => { for (let k = 0; k < t.depth; k++) { m.uniforms.uH.value = (k + 0.5) / t.depth; draw(m, t, k); gl.getContext().finish() } }
  const fine = block(F, F), shape = block(N, D), lit = block(N, D); fill(fine, mk(FINE, { uH: { value: 0 } })); fill(shape, mk(SHAPE, { uH: { value: 0 } })); fill(lit, mk(LIGHT, { uH: { value: 0 }, uS: { value: shape.texture } })); shape.dispose(); view = mk(VIEW, { uPart: { value: new THREE.Vector2() }, uV: { value: lit.texture }, uF: { value: fine.texture } })
}
/** The points of one upright strip, the lowest row first. */
window.strip = (x, w) => {
  const t = new THREE.WebGLRenderTarget(w, FAR.high, { depthBuffer: false, type: THREE.UnsignedByteType }), px = new Uint8Array(w * FAR.high * 4); view.uniforms.uPart.value.set(x / FAR.wide, w / FAR.wide); draw(view, t); gl.readRenderTargetPixels(t, 0, 0, w, FAR.high, px); t.dispose(); let out = ''; for (let i = 0; i < px.length; i += 32768) out += String.fromCharCode(...px.subarray(i, i + 32768)); return btoa(out)
}
