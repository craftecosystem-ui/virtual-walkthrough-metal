/**
 * The hall of the Sky is one astrolabe. Its vault is the true sky with the pole in the shaft, gold let into blued steel, turned as the sky stands at the hour;
 * its floor is the dial of the 24 hours with noon in the south; and from where the sun stands on its path a beam falls on the hour.
 */
import * as THREE from 'three'
import { FLOORS } from '../world/plan'
import { image } from './again'
import { GIVE, HEAD, ONLY, raw, type Uniforms } from './glsl'

/** Which kind of surface each skin of the hall is: 1 wall, 2 vault, 3 floor, 4 the edges and tops of the stands, 5 their sides, 6 the plain steel of ledges and doors and of the pierced plate. */
const KIND: Readonly<Record<string, number>> = { iron: 1, dark: 1, gate: 1, dusk: 1, vault: 2, floor: 3, top: 4, block: 5, steel: 6 }
export const HALL = 'sky'
export const kindIn = (room: string, skin: string) => (room === HALL ? KIND[skin.split('@')[0]] ?? 0 : 0)
/** Light strips lie hidden in the rim of the pierced plate, on the drum under the vault and over the arches. From the floor one saw their edge as a hard white line, so what is seen of them is dull brass; the light they throw is in the stored light and stays. */
export const stripIn = (room: string, skin: string): [number, number, number] | null => (room === HALL && skin.split('@')[0] === 'evening' ? [0.075, 0.058, 0.024] : null)
/** Metres from the shaft's axis: the edge of the chart, the equator, and the ring of the numerals where the beam falls. */
const HALF = 23.5, EQUATOR = 13.5, DIAL = 17.1
const n = (x: number) => { const s = String(+x.toFixed(5)); return /[.e]/.test(s) ? s : `${s}.` }, Y = n(FLOORS.sky)

/** The pierced plate that hangs in the west: its middle, its reach, and the metres at which its own chart lays the equator. */
const TILT = (28 * Math.PI) / 180, SIDE = (195 * Math.PI) / 180, PLATE = [16.1 * Math.sin((255 * Math.PI) / 180), FLOORS.sky + 3.95, -16.1 * Math.cos((255 * Math.PI) / 180)], REACH = 2.4, OWN = REACH / Math.tan((54 * Math.PI) / 180)
const UP = [Math.sin(SIDE) * Math.sin(TILT), Math.cos(TILT), Math.cos(SIDE) * Math.sin(TILT)], vec = (v: number[]) => `vec3(${v.map(n).join(',')})`
/** How far from the pole the opening lies through which the beam comes: just where the outer wall begins to lean, so that the light passes under the pierced plate at every hour. */
const OPENING = 20.4

export const HEAVENS = `
uniform sampler2D uChart;uniform sampler2D uHourSigns;uniform vec4 uTurned;/* the sky's turn, the bearing of the hour, and of the sun on its path: its way from the pole, its bearing */uniform vec4 uRay;/* the beam's colour, and how much it is day */
const vec3 GOLD=vec3(1.,.70,.27);
float vaultAt(float r){return ${Y}+8.6-4.4*pow(max(r-11.3,0.)/12.2,1.6);}
vec2 laid(float r,float a){return vec2(sin(a),-cos(a))*r/${n(2 * HALF)}+.5;}
float drawn(float d){d=(d-.5)*.6;return clamp(d/max(fwidth(d),.0015)+.5,0.,1.);}
/* how much of a point a line covers: its distance, half its width, the width of the point */
float ruled(float d,float w,float f){return clamp((w-d)/f+.5,0.,1.)*min(1.,2.5*w/f+.35);}
float tick(float deg,float r){return abs(fract(deg+.5)-.5)*r*.0174533;}
void heavens(vec3 p,vec3 N,vec3 v,inout vec3 base,inout vec3 orm,inout vec3 n,vec3 mean,out vec3 shine){
  float r=length(p.xz),a=atan(p.x,-p.z),gold=0.,own=0.,worn=clamp(lum(base)/max(lum(mean),1e-3),.35,1.6),edge=pow(1.-clamp(dot(n,v),0.,1.),2.5);shine=vec3(0.);
#if CHART==4
  base=vec3(.40,.265,.10)*worn;orm.g=max(orm.g,.32);orm.b=1.;shine=GOLD*.045*worn;return;/* the top of a stand glows a little, as from the lamp over its work */
#endif
#if CHART==6
  base=mix(vec3(.030,.058,.155)*worn,vec3(.095,.060,.20),edge*.6);orm.g=min(orm.g,.30);orm.b=.95;
  {vec3 q=(p-${vec(PLATE)})*vec3(-1.,1.,1.);const vec3 up=${vec([-UP[0], UP[1], UP[2]])},e1=${vec([Math.sin((105 * Math.PI) / 180), 0, -Math.cos((105 * Math.PI) / 180)])};
  if(abs(dot(q,up))<.05&&length(q)<2.5){vec2 k=vec2(dot(q,e1),dot(q,cross(up,e1)));float e=length(k),f=fwidth(e),ra=atan(k.y,k.x);float c=texture(uChart,laid(e*${n(EQUATOR / OWN)},-ra)).r;float in_=1.-smoothstep(2.28,2.32,e),st=drawn(c-.085)*in_,li=drawn(c)*in_;
    float rings=max(ruled(abs(e-${n(OWN)}),.005,f),max(ruled(abs(e-${n(OWN * Math.tan(Math.PI / 6))}),.005,f),ruled(abs(e-2.27),.007,f)));gold=max(smoothstep(2.31,2.33,e),max(rings,li)*.8);base=mix(base,GOLD*.85,gold);orm.b=1.;shine=vec3(1.,.86,.62)*(st*1.5+.28*smoothstep(.55,.68,c)*in_)+GOLD*gold*.05+vec3(.0050,.0105,.0300)*in_;}}
  return;
#endif
#if CHART==5
  /* the crossed lines of the etched iron are let in with gold wire */
  gold=1.-smoothstep(.45,.80,worn);base=mix(mix(vec3(.075,.125,.29)*worn,vec3(.11,.07,.23),edge*.6),GOLD*.7,gold);orm.g=mix(min(orm.g,.34),.32,gold);orm.b=mix(.95,1.,gold);shine=mix(vec3(.0075,.0165,.046)*worn*mix(.55,1.,smoothstep(0.,1.1,p.y-${Y})),GOLD*.05,gold);return;/* a stand in the shade of the drum keeps the blue of its steel, most below its work */
#endif
#if CHART==3
  {float deg=a*57.29578,f=fwidth(r)+1e-4;vec2 along=vec2(cos(a),sin(a));float g=abs(dot(dFdx(p.xz),along))+abs(dot(dFdy(p.xz),along))+1e-4;
  float o=deg/15.+12.,hr=floor(o+.5),u=(o-hr)*.2617994*r;gold=clamp((textureGrad(uHourSigns,vec2((mod(hr,12.)+.5+u/1.4)/12.,.5+(r-17.1)/1.4),vec2(dFdx(p.x),dFdx(p.z))/vec2(16.8,1.4),vec2(dFdy(p.x),dFdy(p.z))/vec2(16.8,1.4)).r-.5)*.2/max(length(fwidth(p.xz))*.5,.001)+.5,0.,1.)*step(16.42,r)*step(r,17.78)*step(abs(u),.68);
  gold=max(gold,max(max(ruled(abs(r-12.15),.012,f),ruled(abs(r-12.55),.028,f)),max(ruled(abs(r-15.85),.012,f),ruled(abs(r-16.02),.028,f))));
  gold=max(gold,max(max(ruled(abs(r-16.36),.010,f),ruled(abs(r-17.84),.010,f)),max(ruled(abs(r-18.),.028,f),ruled(abs(r-19.6),.012,f))));
  float hour=ruled(tick(deg/15.,r)*15.,.012,g);gold=max(gold,hour*max(step(11.6,r)*step(r,15.85),step(18.,r)*step(r,19.6)));
  gold=max(gold,max(ruled(tick(deg,r),.010,g),ruled(tick(deg/5.,r)*5.,.020,g))*step(16.02,r)*step(r,16.36));gold=max(gold,ruled(tick(deg/3.75,r)*3.75,.010,g)*step(12.15,r)*step(r,12.55));}
  base=mix(vec3(.046,.063,.108)*worn,vec3(.60,.40,.145),gold);orm.g=mix(orm.g,.30,gold);orm.b=mix(orm.b,1.,gold);
  float b=a-uTurned.y;vec2 q=vec2(sin(b)*r,cos(b)*r-${n(DIAL)});float e=length(q*vec2(1.,.80));
  shine=uRay.rgb*((1.-smoothstep(.47,.66,e))*(.60*worn+1.2*gold)+exp(-e*e*.5)*(.09+.75*gold));shine+=GOLD*gold*.028;return;
#endif
  bool round_=N.y<-.5||abs(dot(N.xz,p.xz))>.6*r,shaft=r<11.75&&N.y>-.35&&round_;float down=max(vaultAt(r)-p.y,0.),h=p.y-${Y};
#if CHART==2
  shaft=false;round_=true;down=0.;
#endif
  /* blued steel: darker towards the vault, violet where one looks along it */
  worn=mix(1.,worn,.8);base=mix(mix(vec3(.048,.110,.285),vec3(.028,.063,.205),smoothstep(.5,6.5,h))*worn,vec3(.090,.058,.205)*worn,edge*.7);base=mix(base,GOLD*.40,(1.-smoothstep(.45,.80,worn))*.30);orm.g=clamp(orm.g*.85,.24,.42);orm.b=.94;shine=vec3(.0045,.0100,.0320)*smoothstep(3.,7.,h);
  if(shaft){/* the drum in the middle carries a scale of 360 degrees, and the lines of the hours go up it */
    float deg=a*57.29578,f=fwidth(p.y)+1e-4,g=length(fwidth(p.xz))+1e-4,y=h-3.02,band=step(abs(y),.20);
    gold=max(max(ruled(abs(abs(y)-.20),.012,f),ruled(abs(h-.95),.012,f)),band*max(ruled(tick(deg,r),.012,g)*step(-.02,y),ruled(tick(deg/5.,r)*5.,.018,g)));gold=max(gold,ruled(tick(deg/15.,r)*15.,.010,g)*step(.95,h)*.9);own=.04*gold;
  }else if(round_){
    float rho=r+down,keep=smoothstep(4.3,5.3,h);vec2 at=laid(rho,a-uTurned.x);float c=texture(uChart,at).r,li=drawn(c)*keep,st=drawn(c-.040)*keep;gold=max(st,li*.85);own=max(st*.95,li*.09);/* lines are thinner than stars: what lies deeper inside an edge than half a line is a star */
    float b=a-uTurned.y;vec2 q=vec2(sin(b)*rho,cos(b)*rho-${n(OPENING)}),k=vec2(sin(a-uTurned.w)*rho,cos(a-uTurned.w)*rho-uTurned.z);float l=length(q),g=atan(q.y,q.x),ray=abs(fract(g*3.8197)-.5)*2.;
    float w=fwidth(l)+.003,disc=1.-smoothstep(.42,.42+w,l),rays=(1.-smoothstep(.0,.06,ray*l-.30*(.95-l)))*step(.50,l)*step(l,.95)*uRay.w;
    float ball=(1.-smoothstep(.17,.17+w,length(k)))*step(1.,l);/* where the sun truly stands on its path, beside the opening */
    gold=max(gold*step(1.,l),max(max(disc,rays),ball));own=l<1.?0.:max(own,ball);shine+=uRay.rgb*(disc*2.4+rays*.6+.13*exp(-l*l*.4));
  }
  base=mix(base,GOLD*.85,gold);orm.g=mix(orm.g,.32,gold);orm.b=mix(orm.b,1.,gold);n=normalize(mix(n,N,gold*.8));shine+=GOLD*own;
}
/* The room was baked for grey iron, and its lamps left dark patches there that nothing seems to throw. What is darker than the room's mean is brought nearer to it; the shadows of the great ring sphere in the two halls keep more. */
vec3 calmed(vec3 E,vec3 mean,vec3 p){float s=p.x/length(p.xz),east=step(.215,s),k=max(lum(mean),1e-3)*1.2,e=max(lum(E),k*.012);return (E*pow(max(k/e,1.),abs(s)<.215?.32:mix(.52,.68,east))+mean*mix(.05,.12,east))*(1.+.95*east);}
`
/** Right ascension and declination of the sun, in degrees: good to a fiftieth of a degree. */
export function sunOn(day: Date) {
  const R = Math.PI / 180, d = day.getTime() / 864e5 - 10957.5, g = (357.529 + 0.98560028 * d) * R, l = (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * R, e = 23.439 * R
  return { ra: Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)) / R, dec: Math.asin(Math.sin(e) * Math.sin(l)) / R }
}
/** How the hall stands at a moment: the beam by the hour of the clock, noon in the south and morning in the east; the stars and the sun on its path as they truly stand then over a place of this longitude. Clocks keep the time of a zone, so the two may lie apart by some minutes. In high summer the sun's place would lie inside the shaft: it stays at the edge of the vault then. */
export function standing(hours: number, when: Date, lon: number) {
  const { ra, dec } = sunOn(when), R = Math.PI / 180, turn = 180 + 280.46062 + 360.98564737 * (when.getTime() / 864e5 - 10957.5) + lon
  return { turn: (turn % 360) * R, sun: ((turn - ra) % 360) * R, bearing: (180 + (hours - 12) * 15) * R, path: Math.max(12, EQUATOR * Math.tan(((90 - dec) * R) / 2)) }
}
const vault = (r: number) => FLOORS.sky + 8.6 - 4.4 * (Math.max(r - 11.3, 0) / 12.2) ** 1.6
const outer = (a: number) => { const c = -Math.cos(a); return 2.5 * c + Math.sqrt(441 - 6.25 * (1 - c * c)) }
/** The place in the hall that the chart lays at `from` metres from the pole: on the vault, or on the outer wall that goes on below it and leans inwards at its top. */
export function placeIn(from: number, a: number): THREE.Vector3 {
  const q = outer(a), high = vault(q - 1.65), at = (r: number, y: number) => new THREE.Vector3(Math.sin(a) * r, y, -Math.cos(a) * r); if (from <= q - 1.65) return at(from, vault(from))
  for (let y = high; y > FLOORS.sky + 2; y -= 0.02) { const r = q - 1.65 * Math.max(0, (y - high + 1.875) / 1.875) ** 2.6; if (r + vault(r) - y >= from) return at(r, y) }
  return at(q, FLOORS.sky + 2)
}

/** Which way the wall looks at the opening. */
export function leaning(a: number): THREE.Vector3 {
  const up = placeIn(OPENING - 0.3, a).sub(placeIn(OPENING + 0.3, a)), side = placeIn(OPENING, a + 0.04).sub(placeIn(OPENING, a - 0.04)), out = up.cross(side).normalize(), p = placeIn(OPENING, a)
  return out.x * p.x + out.z * p.z > 0 ? out.negate() : out
}

export class Heavens {
  readonly u: Uniforms = { uChart: { value: null }, uHourSigns: { value: null }, uTurned: { value: new THREE.Vector4(0, 0, 18, 0) }, uRay: { value: new THREE.Vector4(1, 0.8, 0.5, 1) } }
  readonly beam: THREE.Mesh
  readonly lamp: THREE.Mesh
  private tone = new THREE.Vector3()
  constructor(u: Uniforms) {
    const g = new THREE.CylinderGeometry(1, 1, 1, 40, 1, true)
    this.beam = new THREE.Mesh(g, raw(`${HEAD}in vec3 position;in vec3 normal;uniform vec3 uFrom;uniform vec3 uTo;uniform mat4 viewMatrix;uniform mat4 projectionMatrix;out vec3 vP;out vec3 vN;out float vT;
void main(){float t=.5-position.y;vec3 w=normalize(uTo-uFrom),s=normalize(cross(w,vec3(0.,1.,0.))),k=cross(s,w);vec3 o=s*position.x+k*position.z;vN=o;vT=t;vP=mix(uFrom,uTo,t)+o*mix(.30,.52,t);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
    `${HEAD}in vec3 vP;in vec3 vN;in float vT;out vec4 o;uniform vec3 cameraPosition;uniform vec3 uFrom;uniform vec3 uTo;uniform vec3 uTone;uniform vec3 uWall;${GIVE}${ONLY}
void main(){vec3 v=normalize(cameraPosition-vP),w=normalize(uTo-uFrom);v=normalize(v-w*dot(v,w));float k=abs(dot(normalize(vN),v));o=only(give(uTone*(k*k*(.55+.45*(1.-vT)))*smoothstep(.10,.75,dot(vP-uFrom,uWall))*(1.-smoothstep(.97,1.,vT))));}`,
    { uExpo: u.uExpo, uFrom: { value: new THREE.Vector3() }, uTo: { value: new THREE.Vector3() }, uTone: { value: this.tone }, uWall: { value: new THREE.Vector3() } }, { side: THREE.FrontSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor }))
    this.beam.name = 'beam of the hour'; this.beam.frustumCulled = false; this.beam.renderOrder = 11; this.beam.visible = false; this.at(17.25)
    /* What shines through the holes of the pierced plate. */
    const g2 = new THREE.CircleGeometry(REACH - 0.06, 48), lit = raw(`${HEAD}in vec3 position;uniform mat4 modelViewMatrix;uniform mat4 projectionMatrix;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, `${HEAD}out vec4 o;${GIVE}void main(){o=give(vec3(3.4,2.9,2.1));}`, { uExpo: u.uExpo }, { side: THREE.DoubleSide })
    this.lamp = new THREE.Mesh(g2, lit); this.lamp.name = 'light behind the plate'; this.lamp.renderOrder = 2; this.lamp.visible = false; const up = new THREE.Vector3(...(UP as [number, number, number])); this.lamp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), up); this.lamp.position.set(...(PLATE as [number, number, number])).addScaledVector(up, 0.03)
  }
  private asked = false
  /** Only who comes near the hall fetches its chart. */
  fetch() {
    if (this.asked) return; this.asked = true
    for (const [name, file] of [['uChart', 'chart'], ['uHourSigns', 'hours']] as const) void image(`/world/sky/${file}.png`).then((i) => { const t = new THREE.Texture(i); t.colorSpace = THREE.NoColorSpace; t.format = THREE.RedFormat; t.unpackAlignment = 1; t.flipY = false; t.anisotropy = 4; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; this.u[name].value = t }, () => { this.asked = false })
  }
  dispose() { for (const k of ['uChart', 'uHourSigns']) { (this.u[k].value as THREE.Texture | null)?.dispose(); this.u[k].value = null } }
  /** `up`: whether the sun is over the horizon; without it the light is the moon's. */
  at(hours: number, up = hours > 5.75 && hours < 18.25, when = new Date(), lon = 88) {
    const s = standing(hours, when, lon), low = THREE.MathUtils.smoothstep(Math.abs(hours - 12), 3, 6), m = (this.beam.material as THREE.RawShaderMaterial).uniforms, [r, g, b] = up ? [1.45, 1.12 - 0.27 * low, 0.72 - 0.34 * low] : [0.6, 0.76, 1.12]
    ;(this.u.uTurned.value as THREE.Vector4).set(s.turn, s.bearing, s.path, s.sun); (this.u.uRay.value as THREE.Vector4).set(r, g, b, up ? 1 : 0); this.tone.set(r, g, b).multiplyScalar(up ? 0.22 : 0.17)
    ;(m.uFrom.value as THREE.Vector3).copy(placeIn(OPENING, s.bearing)); (m.uTo.value as THREE.Vector3).set(Math.sin(s.bearing) * DIAL, FLOORS.sky + 0.01, -Math.cos(s.bearing) * DIAL)
    /* the beam grows out of the wall from nothing: its strength goes by the way from the wall, or the wall would cut a hard edge into it */
    ;(m.uWall.value as THREE.Vector3).copy(leaning(s.bearing))
  }
  /** Before a picture is drawn: whether the hall is in it. */
  show(on: boolean) { this.beam.visible = this.lamp.visible = on }
}
