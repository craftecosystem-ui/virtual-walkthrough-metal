/**
 * The hours of the day in the open air. The evening is what was made first: with `uHours` at nothing its programs run as they always did, to the last point.
 * By night the sky is reckoned anew, and the sea of clouds is the evening's own picture in the light of the moon: what is kept of it is how much brighter each place is than what lies round it.
 */
import * as THREE from 'three'
import { read } from './moonface'
import type { Uniforms } from './glsl'
import type { Hour, Tier } from './state'

const at = (az: number, el: number) => { const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180; return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)] as const }
/** Where the moon stands: left of the great bell and above it, for whoever comes over the bridge. */
export const MOON_AT = at(332, 27)
/** Where the sun stands by day: behind the right shoulder of whoever comes over the bridge, so that the great bell is lit and the rings throw their shadows on it. */
export const DAY_AT = at(140, 42)
/** Its width in degrees. The real one is half a degree wide. */
export const MOON_WIDE = 13.5
/** By day the eye is a little narrower wherever the sky is seen. */
export const DAY_EYE = 0.8
/** What a place shows of its light by day, beside the sky over it, and which of its skins show less. The leaves of the crown that turn their inner side to the sun (brass, thread, bronze) have three to five times the evening's light, and only narrowed is the brass gold and no cream; those with their back to it (gold, silver) have hardly more than by evening and keep it, as the deck does. */
const LEAVES = { brass: 0.37, bronze: 0.56, thread: 0.56, copper: 0.75 }, SUNNY: Readonly<Record<string, { all: number; skins: Readonly<Record<string, number>> }>> = { crown: { all: 0.84, skins: Object.fromEntries(Object.entries(LEAVES).flatMap(([k, v]) => [[k, v], [`rim-${k}`, v]])) } }
/** What a place shows more of by night. The deck of the Lip has as much light as by evening, but it is dark metal and lived from the glow in the west that it mirrored: without this a visitor would walk in the dark there. The two decks of The Hold lose less, for the lamps under the great bell reach them. */
const MOONLIT: Readonly<Record<string, Readonly<Record<string, number>>>> = { 'lip-east': { deck: 2.5 }, 'lip-west': { deck: 2.5 }, 'hold-west': { deck: 1.3, floor: 1.3 }, 'hold-east': { deck: 1.3, floor: 1.3 } }
/** The places named above, by the names they have in the plan: another name would do nothing, and nobody would hear of it. */
export const SHARED: readonly string[] = [...Object.keys(SUNNY), ...Object.keys(MOONLIT)]
/** The exposure of a place at its hour (x night, y day), for one of its skins; by evening it is the number it was. A skin may be cut into pieces, `deck@f0`. */
export function shownAt(from: { value: number }, place: string, at: () => { x: number; y: number }, skin = ''): { value: number } {
  const base = skin.split('@')[0], day = SUNNY[place]?.skins[base] ?? SUNNY[place]?.all ?? 1, night = MOONLIT[place]?.[base] ?? 1; if (day === 1 && night === 1) return from
  return { get value() { const { x, y } = at(); return x > 0 || y > 0 ? from.value * (1 + (night - 1) * x + (day - 1) * y) : from.value } } as { value: number }
}
/** Seconds in which the eye closes before another hour, and opens after it. */
const CLOSES = 0.35, OPENS = 0.7
/** Seconds after which the hour changes even if a picture for it has not come. */
const PATIENT = 15
const n = (x: number) => { const s = String(+x.toFixed(6)); return /[.e]/.test(s) ? s : `${s}.` }, flat = Math.hypot(MOON_AT[0], MOON_AT[2])

/** x: how much it is night; y: how much it is day. */
export const HOURS = 'uniform vec2 uHours;\n'
/** The colour of the air far away by night, toward the side of the moon and away from it. */
export const AIR = `vec3 airAt(vec3 a,vec2 to){if(uHours.x>0.)a=mix(a,mix(vec3(.011,.018,.036),vec3(.024,.033,.055),smoothstep(-.6,1.,dot(to,vec2(${n(MOON_AT[0] / flat)},${n(MOON_AT[2] / flat)})))),uHours.x);if(uHours.y>0.)a=mix(a,vec3(.25,.36,.52),uHours.y);return a;}\n`

const FACE = `vec3 moonFace(vec3 c,vec3 d,float m){
  vec3 F=-vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z),U=cross(MOON_R,MOON);float z=max(dot(MOON,F),.1);U-=F*dot(U,F);U/=max(length(U),1e-4);vec3 o=d*(z/max(dot(d,F),.05))-MOON;/* round on the screen, where the lens would draw it out towards the corners */
  vec2 p=vec2(dot(o,cross(F,U)),dot(o,U))*sqrt(z)/${n(Math.tan((MOON_WIDE / 2) * (Math.PI / 180)) * 2.06)};float r=length(p)*2.06;if(r>1.4)return c;
  vec3 l=pow(texture(uMoon,vec2(p.x,-p.y)+.5).rgb,vec3(3.))*vec3(.93,.86,.71);return mix(c,l+c*(1.-.4*smoothstep(0.,.25,l.g))/* what the sun does not reach takes the colour of the sky round it */,clamp((1.-r)/max(fwidth(r),1e-5)+.5,0.,1.)*uMoonOn);}
`
const LIGHTS = `    if(d.y>.04){vec2 q=d.xz/(d.y+.35)*160.,i=floor(q);float h=skyHash(i);if(h>.972){vec2 f=fract(q)-.5-.3*(vec2(skyHash(i+7.),skyHash(i+3.))-.5);float own=skyHash(i+11.);c+=mix(vec3(.75,.85,1.),vec3(1.,.9,.74),own*own)*(1.-smoothstep(0.,.12,length(f)))*smoothstep(.04,.4,d.y)*(1.-exp(-max(a-${n(MOON_WIDE / 2 + 0.5)},0.)/16.))*(h-.972)*22.*(.8+.2*sin(uTime*(1.+2.*own)+own*40.));}}
    if(uMoonOn>0.&&m>.98)c=moonFace(c,d,m);`
/** The sky by night. `clear`: with the disc of the moon and the stars; without them for glass that scatters. */
export const nightOf = (clear: boolean) => `
${clear ? 'uniform sampler2D uMoon;uniform float uMoonOn;uniform mat4 viewMatrix;' : ''}
const vec3 MOON=vec3(${MOON_AT.map(n).join(',')});const vec3 MOON_R=vec3(${n(-MOON_AT[2] / flat)},0.,${n(MOON_AT[0] / flat)});
/** How much brighter the clouds are in this direction than round about. What lies over the horizon gives nothing to them. */
float billow(vec3 d){float l=log2(float(textureSize(uSky,0).x)/48.);vec3 a=normalize(cross(d,vec3(0.,1.,0.))+1e-5),b=cross(a,d);float s=0.;for(int i=0;i<6;i++){float t=float(i)*1.0472;vec3 q=d+(a*cos(t)+b*sin(t))*.07;q.y=min(q.y,-.03);s+=dot(textureLod(uSky,q,l).rgb,vec3(.2126,.7152,.0722));}return dot(textureLod(uSky,d,0.).rgb,vec3(.2126,.7152,.0722))*6./max(s,1e-4);}
${clear ? FACE : ''}vec3 nightAt(vec3 d,float picture){
  float e=degrees(asin(clamp(d.y,-1.,1.))),m=clamp(dot(d,MOON),-1.,1.),a=degrees(acos(m)),s=smoothstep(-.6,1.,dot(d.xz,MOON.xz)/max(length(d.xz),1e-4)*${n(1 / flat)});
  vec3 low=vec3(.0084,.0143,.0294)+s*vec3(.0092,.0118,.0151),c;
  if(e>0.){c=vec3(.0013,.0026,.0074)+low*exp(-e/13.)+vec3(.0357,.0454,.0609)*exp(-a/${n(MOON_WIDE / 2)})+vec3(.0092,.013,.0202)*exp(-a/19.);
${clear ? LIGHTS : ''}}
  else{float r=picture>0.?mix(1.,pow(billow(d),1.5),picture):1.,h=exp(min(e+.25,0.)/1.3);c=mix((vec3(.0101,.0143,.026)+s*s*vec3(.0294,.0344,.0441))*r,vec3(.0013,.0026,.0074)+low,h);}
  return c;}
`
export const NIGHT = nightOf(true)

/** The day: the clouds are the evening's own, both the sea below and the thin ones above, told by how much brighter they are than what lies round them. */
export const DAY = `
const vec3 NOON=vec3(${DAY_AT.map(n).join(',')});
float wisp(vec3 d){float l=log2(float(textureSize(uSky,0).x)/48.);vec3 a=normalize(cross(d,vec3(0.,1.,0.))+1e-5),b=cross(a,d);float s=0.;for(int i=0;i<6;i++){float t=float(i)*1.0472;vec3 q=normalize(d+(a*cos(t)+b*sin(t))*.16);q.y=max(q.y,.02);s+=dot(textureLod(uSky,q,l).rgb,vec3(.2126,.7152,.0722));}return dot(textureLod(uSky,d,0.).rgb,vec3(.2126,.7152,.0722))*6./max(s,1e-4);}
vec3 dayAt(vec3 d,float picture){
  float e=degrees(asin(clamp(d.y,-1.,1.)));vec3 low=vec3(.25,.36,.52),deep=vec3(.022,.072,.24),k;
  if(e>0.){float a=degrees(acos(clamp(dot(d,NOON),-1.,1.)));vec3 c=deep+(low-deep)*exp(-e/13.)+vec3(.40,.37,.31)*exp(-a/5.)+vec3(.10,.11,.12)*exp(-a/24.)+vec3(12.,11.4,10.3)*(1.-smoothstep(.9,1.15,a));
    k=picture>0.?mix(c,vec3(.50,.53,.58),smoothstep(1.,1.75,wisp(d))*smoothstep(1.5,8.,e)*.8*picture):c;}
  else{float r=picture>0.?mix(1.,pow(billow(d),2.2),picture):1.;k=mix(vec3(.27,.305,.365)*clamp(r,.3,1.9),low,exp(min(e+.25,0.)/2.2));}
  return k;}
`

/** What the house has to do when the hour changes. */
export interface Turning { /** Whether anything is shown yet. */ begun: boolean; /** Ask for the files of this hour. */ turn(h: Hour): void; /** Whether they are here. */ ready: boolean; /** Show them. */ turned(): void }

/** Turns the open air from one hour to another: what that hour needs is fetched while all stays as it is, then the picture goes dark for a moment and opens again in the other light. */
export class Hours {
  readonly at = new THREE.Vector2(0, 0)
  lid = 1
  private shown: Hour = 'gold'
  private to: Hour = 'gold'
  private waited = 0
  private moon: THREE.IUniform<THREE.Texture | null> = { value: null }
  private on: THREE.IUniform<number> = { value: 0 }
  private asked = false
  constructor(u: Uniforms, private tier: Tier) { u.uHours = { value: this.at } }
  get uniforms(): Uniforms { return { uMoon: this.moon, uMoonOn: this.on } }
  /** Once a picture. */
  step(hour: Hour, dt: number, house: Turning) {
    if (hour === 'night' && !this.asked) { this.asked = true; void read(this.tier !== 'low').then((t) => { this.moon.value = t; this.on.value = 1 }, () => { this.asked = false }) }
    if (hour !== this.to) { this.to = hour; this.waited = 0; house.turn(hour) }
    if (this.to === this.shown) { this.lid = Math.min(1, this.lid + dt / OPENS); return }
    this.waited += dt; const ready = (house.ready && (this.to !== 'night' || this.on.value === 1)) || this.waited > PATIENT; if (!ready && house.begun) { this.lid = Math.min(1, this.lid + dt / OPENS); return }
    this.lid = dt && house.begun ? Math.max(0, this.lid - dt / CLOSES) : 0; if (this.lid > 0) return
    this.shown = this.to; this.at.set(this.to === 'night' ? 1 : 0, this.to === 'day' ? 1 : 0); house.turned(); if (!dt || !house.begun) this.lid = 1
  }
  /** Whether nothing of the hour is still on its way. */
  settled(hour: Hour) { return this.to === hour && this.to === this.shown && this.lid === 1 && (this.to !== 'night' || this.on.value === 1) }
  dispose() { this.moon.value?.dispose(); this.moon.value = null }
}
