/**
 * The hall of the Sky is one astrolabe. Its vault is the true sky with the pole in the shaft, gold let into blued steel, turned as the sky stands at the hour;
 * its floor is the dial of the 24 hours with noon in the south; and from where the sun stands on its path a beam falls on the hour.
 */
import * as THREE from 'three'
import { FLOORS } from '../world/plan'
import { GIVE, HEAD, ONLY, raw, type Uniforms } from './glsl'

/** Which kind of surface each skin of the hall is: 1 wall, 2 vault, 3 floor, 4 the edges and tops of the stands, 5 their sides, 6 the plain steel of ledges and doors and of the pierced plate. */
const KIND: Readonly<Record<string, number>> = { iron: 1, dark: 1, gate: 1, dusk: 1, vault: 2, floor: 3, top: 4, block: 5, steel: 6 }
export const HALL = 'sky'
export const kindIn = (room: string, skin: string) => (room === HALL ? KIND[skin.split('@')[0]] ?? 0 : 0)
/** Metres from the shaft's axis: the edge of the chart, the equator, and the ring of the numerals where the beam falls. */
const HALF = 23.5, EQUATOR = 13.5, DIAL = 15.6
const n = (x: number) => { const s = String(+x.toFixed(5)); return /[.e]/.test(s) ? s : `${s}.` }, Y = n(FLOORS.sky)

export const HEAVENS = `
uniform sampler2D uChart;uniform vec4 uTurned;uniform float uLands;/* the sky's turn, the bearing of the sun, its way from the pole, how much it is day */
float vaultAt(float r){return ${Y}+8.6-4.4*pow(max(r-11.3,0.)/12.2,1.6);}
vec2 laid(float r,float a){return vec2(sin(a),-cos(a))*r/${n(2 * HALF)}+.5;}
float drawn(float d){d=(d-.5)*.6;return clamp(d/max(fwidth(d),.0015)+.5,0.,1.);}
void heavens(vec3 p,vec3 N,inout vec3 base,inout vec3 orm,inout vec3 n,vec3 mean,out vec3 shine){
  float r=length(p.xz),a=atan(p.x,-p.z),gold=0.,own=0.;const vec3 GOLD=vec3(1.,.70,.27);shine=vec3(0.);float worn=clamp(lum(base)/max(lum(mean),1e-3),.35,1.6);
#if CHART==4
  base=vec3(.46,.31,.12)*worn;orm.g=max(orm.g,.34);orm.b=1.;return;
#endif
#if CHART==6
  base=vec3(.040,.072,.165)*worn;return;
#endif
#if CHART==5
  /* the crossed lines of the etched iron are let in with gold wire */
  gold=1.-smoothstep(.45,.80,worn);base=mix(vec3(.030,.052,.13)*worn,GOLD*.8,gold);orm.g=mix(orm.g,.32,gold);orm.b=mix(orm.b,1.,gold);shine=GOLD*gold*.03;return;
#endif
#if CHART==3
  vec3 c=texture(uChart,laid(r,a)).rgb;gold=drawn(c.b);base=mix(vec3(.030,.044,.082)*worn,vec3(.80,.55,.20),gold);orm.g=mix(orm.g,.30,gold);orm.b=mix(orm.b,1.,gold);
  float b=a-uTurned.y;vec2 q=vec2(sin(b)*r,cos(b)*r-uLands);float e=length(q*vec2(1.,.80));vec3 light=mix(vec3(.62,.78,1.15),vec3(1.5,1.13,.68),uTurned.w);
  shine=light*((1.-smoothstep(.52,.74,e))*(.55*worn+1.1*gold)+.10*exp(-e*e*.55)*(1.+3.*gold));shine+=GOLD*gold*.045;return;
#endif
  bool round_=N.y<-.5||abs(dot(N.xz,p.xz))>.6*r,shaft=r<11.75&&N.y>-.35&&round_;float down=max(vaultAt(r)-p.y,0.),h=p.y-${Y};
#if CHART==2
  shaft=false;round_=true;down=0.;
#endif
  vec3 blue=mix(vec3(.052,.125,.35),vec3(.024,.056,.235),smoothstep(.5,6.5,h));base=blue*worn*1.2;float wire=(1.-smoothstep(.45,.80,worn))*.34;base=mix(base,GOLD*.55,wire);shine=vec3(.0035,.0085,.030)*smoothstep(3.,7.,h);
  if(shaft){/* the drum in the middle carries a scale of 360 degrees, and the lines of the hours go up it */
    float deg=a*57.29578,w=fwidth(p.y)+.004,y=h-3.02,band=1.-smoothstep(.20,.20+w,abs(y));float t=abs(fract(deg)-.5)*.1972*2.;float five=abs(fract(deg/5.+.5)-.5)*5.*.1972;
    float ends=1.-smoothstep(.012,.012+w,min(abs(abs(y)-.20),abs(h-.95)));float tick=(1.-smoothstep(.012,.012+w,abs(fract(deg+.5)-.5)*.1972))*step(-.02,y)*band,fives=(1.-smoothstep(.018,.018+w,five))*band;
    float line=1.-smoothstep(.010,.010+w,abs(fract(deg/15.+.5)-.5)*15.*.1972);line*=step(.95,h);gold=max(max(ends,tick),max(fives,line*.9));own=.05*gold;
  }else if(round_){
    float rho=r+down,keep=smoothstep(4.3,5.3,h);vec2 at=laid(rho,a-uTurned.x);vec3 c=texture(uChart,at).rgb;float st=drawn(c.r)*keep,li=drawn(c.g)*keep;gold=max(st,li);own=max(st*1.1,li*.11);
    float b=a-uTurned.y;vec2 q=vec2(sin(b)*rho,cos(b)*rho-uTurned.z);float l=length(q),g=atan(q.y,q.x),ray=abs(fract(g*3.8197)-.5)*2.;vec3 light=mix(vec3(.72,.86,1.15),vec3(1.,.74,.34),uTurned.w);
    float w=fwidth(l)+.003,disc=1.-smoothstep(.50,.50+w,l),rays=(1.-smoothstep(.0,.06,ray*l-.34*(1.05-l)))*step(.58,l)*step(l,1.05);gold=max(gold*step(1.1,l),max(disc,rays));own=l<1.1?0.:own;shine+=light*(disc*1.9+rays*.6+.16*exp(-l*l*.35));
  }
  base=mix(base,GOLD*vec3(.92),gold);orm.g=mix(max(orm.g,.30),.32,gold);orm.b=mix(max(orm.b,.80),1.,gold);n=normalize(mix(n,N,gold*.8));shine+=GOLD*own;
}
`
/** Right ascension and declination of the sun, in degrees: good to a fiftieth of a degree. */
export function sunOn(day: Date) {
  const R = Math.PI / 180, d = day.getTime() / 864e5 - 10957.5, g = (357.529 + 0.98560028 * d) * R, l = (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * R, e = 23.439 * R
  return { ra: Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)) / R, dec: Math.asin(Math.sin(e) * Math.sin(l)) / R }
}
/** How the hall stands at an hour of the clock: noon in the south, morning in the east. The sky is turned so that the sun on its path stands over the hour. In the north's high summer the sun's place would lie inside the shaft: it stays at the edge of the vault then. */
export function standing(hours: number, day: Date) {
  const { ra, dec } = sunOn(day), bearing = 180 + (hours - 12) * 15, own = EQUATOR * Math.tan(((90 - dec) * Math.PI) / 360)
  return { turn: ((bearing + ra) * Math.PI) / 180, bearing: (bearing * Math.PI) / 180, from: Math.min(20, Math.max(12.6, own)), day: hours > 5.75 && hours < 18.25 ? 1 : 0 }
}
/** Between a quarter to five and half past five the pierced plate hangs in the way of the beam: it falls farther out then, on the same line of the hour. */
export const landing = (hours: number) => DIAL + 2.7 * (1 - THREE.MathUtils.smoothstep(Math.abs(hours - 17), 0.5, 0.68))
const vault = (r: number) => FLOORS.sky + 8.6 - 4.4 * (Math.max(r - 11.3, 0) / 12.2) ** 1.6
const outer = (a: number) => { const c = -Math.cos(a); return 2.5 * c + Math.sqrt(441 - 6.25 * (1 - c * c)) }
/** The place in the hall that the chart lays at `from` metres from the pole: on the vault, or where the outer wall goes on below it. */
export function placeIn(from: number, a: number): THREE.Vector3 { const r = Math.min(from, outer(a) - 1.62), y = vault(r) - Math.max(0, from - r) * 0.8; return new THREE.Vector3(Math.sin(a) * r, y, -Math.cos(a) * r) }

export class Heavens {
  readonly u: Uniforms = { uChart: { value: null }, uTurned: { value: new THREE.Vector4(0, 0, 18, 1) }, uLands: { value: DIAL } }
  readonly beam: THREE.Mesh
  private tone = new THREE.Vector3()
  constructor(u: Uniforms) {
    const g = new THREE.CylinderGeometry(1, 1, 1, 40, 1, true)
    this.beam = new THREE.Mesh(g, raw(`${HEAD}in vec3 position;in vec3 normal;uniform vec3 uFrom;uniform vec3 uTo;uniform mat4 viewMatrix;uniform mat4 projectionMatrix;out vec3 vP;out vec3 vN;out float vT;
void main(){float t=.5-position.y;vec3 w=normalize(uTo-uFrom),s=normalize(cross(w,vec3(0.,1.,0.))),k=cross(s,w);vec3 o=s*position.x+k*position.z;vN=o;vT=t;vP=mix(uFrom,uTo,t)+o*mix(.34,.60,t);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
    `${HEAD}in vec3 vP;in vec3 vN;in float vT;out vec4 o;uniform vec3 cameraPosition;uniform vec3 uFrom;uniform vec3 uTo;uniform vec3 uTone;${GIVE}${ONLY}
void main(){vec3 v=normalize(cameraPosition-vP),w=normalize(uTo-uFrom);v=normalize(v-w*dot(v,w));float k=abs(dot(normalize(vN),v));o=only(give(uTone*(k*k*(.55+.45*(1.-vT)))*smoothstep(0.,.03,vT)*smoothstep(1.,.97,vT)));}`,
    { uExpo: u.uExpo, uFrom: { value: new THREE.Vector3() }, uTo: { value: new THREE.Vector3() }, uTone: { value: this.tone } }, { side: THREE.FrontSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor }))
    this.beam.name = 'beam of the hour'; this.beam.frustumCulled = false; this.beam.renderOrder = 11; this.beam.visible = false; this.at(17.25)
  }
  private asked = false
  /** Only who comes near the hall fetches its chart. */
  fetch() { if (this.asked) return; this.asked = true; new THREE.TextureLoader().load('/world/sky/chart.png', (t) => { t.colorSpace = THREE.NoColorSpace; t.flipY = false; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; this.u.uChart.value = t }) }
  at(hours: number, day = new Date()) {
    const s = standing(hours, day), lands = landing(hours); this.u.uLands.value = lands; (this.u.uTurned.value as THREE.Vector4).set(s.turn, s.bearing, s.from, s.day); const m = (this.beam.material as THREE.RawShaderMaterial).uniforms
    ;(m.uFrom.value as THREE.Vector3).copy(placeIn(s.from, s.bearing)); (m.uTo.value as THREE.Vector3).set(Math.sin(s.bearing) * lands, FLOORS.sky + 0.01, -Math.cos(s.bearing) * lands); if (s.day) this.tone.set(0.34, 0.245, 0.13); else this.tone.set(0.10, 0.14, 0.23)
  }
}
