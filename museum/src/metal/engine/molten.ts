import type { Sparks } from './keys/sparks'

/** The metal of the Fire runs: from the tapping hole round the whole pit, out to the trees, the machines and the bell, and with each pour it falls into the mould. The light it throws on brick, iron and floor belongs to the room's baked light, which stands still; this is the part of it that lives: it runs along with the metal, breathes, and swells with the pour. Reckoned from the shape of the channels themselves, for the skins of the Fire alone. */
const LIT = 'fire'
/** Skins that are the metal itself: how many times their own light they give. Seen from afar the channel is one strip with its bars painted on, and gives more, since the bars take half of it. */
const RUNS: Record<string, number> = { molten: 2.1, gridfar: 3, tapmelt: 1.8 }
/** For a skin of a room: null where nothing runs; else its own light times this, and 0 for all that is only lit. */
export const moltenOf = (room: string, skin: string): number | null => (room === LIT ? (RUNS[skin.split('@')[0]] ?? 0) : null)
/** More sparks where the metal comes out and where it falls. */
export const sparksWith = (room: string, list: Sparks[]): Sparks[] => (room !== LIT ? list : [...list.map((s) => (s.name === 'pour' ? { ...s, count: 150, up: 2.1, spread: 1.5, life: 0.75 } : s.name === 'tap' ? { ...s, count: 110, up: 2.4, spread: 1.3, life: 1.3 } : s))])

const RING = 11.46, WAYS = [40, 130, 230, 270, 310, 90, 330.3, 0], ENDS: Record<number, number> = { 330.3: 20.75 }
const spoke = (a: number) => { const q = (a * Math.PI) / 180; return `run=spoke(p,vec2(${Math.sin(q).toFixed(5)},${(-Math.cos(q)).toFixed(5)}),${(ENDS[a] ?? 17).toFixed(2)},run);` }
/** GLSL 3, for the room's program. `run`: the nearest point of any channel in the plan, how far along it, and how far away that is. */
export const MOLTEN = `uniform float uMolten;
vec4 spoke(vec3 p,vec2 d,float far,vec4 was){float s=clamp(dot(p.xz,d),${RING},far);vec2 q=d*s;float w=distance(p.xz,q);return w<was.w?vec4(q,s*1.7,w):was;}
float heat(float s){float t=uTime;return .74+.20*sin(s*1.9-t*1.5+1.3*sin(s*.7-t*.6))+.12*sin(s*5.3-t*3.1)+.05*sin(t*7.3+s);}
float pouring(){float b=fract(uTime/48.);return smoothstep(.193,.205,b)-smoothstep(.555,.6,b);}
vec4 channel(vec3 p){vec2 d=p.xz/max(length(p.xz),.01),q=d*${RING};vec4 run=vec4(q,atan(d.x,-d.y)*${RING},distance(p.xz,q));if(p.x>0.&&p.z<0.){q=d*15.;float w=distance(p.xz,q);if(w<run.w)run=vec4(q,atan(d.x,-d.y)*15.+3.,w);}
  ${WAYS.map(spoke).join('\n  ')}
  return run;}
vec3 one(vec3 l,float d,vec3 e,vec3 n,vec3 v,vec3 base,float rough,float metal){float nl=max(dot(n,l),0.);vec3 H=normalize(l+v);float al=clamp(rough*rough+.08,.05,1.);return e*((1.-metal)*base*(.8*nl+.2*max(.5+.5*dot(n,l),0.))+mix(vec3(.05),base,metal)*(nl*ggx(al,max(dot(n,H),0.))*seen(al,max(nl,1e-3),max(dot(n,v),.03))*3.14159));}
/* the metal itself: dull red where it cools, yellow where it comes hot, and the hot places run along */
vec3 runs(vec3 p,vec3 own){float h=clamp(heat(channel(p).z)-.42,0.,.75)/.75;return dot(own,vec3(.6,.35,.05))*mix(vec3(.9,.10,.004),vec3(1.5,.62,.085),h*h*(3.-2.*h));}
vec3 molten(vec3 p,vec3 n,vec3 v,vec3 skin,float rough,float metal){
  /* sooty iron takes at least this much of it, so that a black machine shows its shape */
  vec3 base=max(skin,vec3(.13,.12,.11));
  vec4 run=channel(p);vec3 to=vec3(run.x,-8.98,run.y)-p;to.y=min(to.y,-.02);float d=length(to);vec3 l=to/d;
  vec3 all=one(l,d,vec3(1.,.36,.085)*(uLive.x*heat(run.z)*(.22-l.y*.78)/(d+.35)*exp(-d*.09)),n,v,base,rough,metal);
  float t=uTime,flick=1.+.10*sin(t*11.)*sin(t*7.7)+.06*sin(t*23.);
  to=vec3(-10.157,-8.45,-17.807)-p;d=length(to);all+=one(to/d,d,vec3(1.,.42,.12)*(uLive.y*flick/(d*d+.5)),n,v,base,rough,metal);
  float w=pouring();if(w>0.){to=vec3(13.85,-6.1,0.)-p;d=length(to);all+=one(to/d,d,vec3(1.,.50,.17)*(uLive.z*w*flick/(d*d+.6)),n,v,base,rough,metal);}
  return all;}
`
/** How strong: the channel for each metre, the tapping hole, the pour. */
export const LIVE = [7.5, 24, 55] as const
