import type { Sparks } from './keys/sparks'

/** The metal of the Fire runs: from the tapping hole round the whole pit, out to the trees, the machines and the bell, and with each pour it falls into the mould. The light it throws on brick, iron and floor belongs to the room's baked light, which stands still; this is the part of it that lives: it runs along with the metal, breathes, and swells with the pour. Reckoned from the shape of the channels themselves, for the skins of the Fire alone. */
const LIT: ReadonlySet<string> = new Set(['fire', /* the pit, its wall and the foot of the post */ 'shaft-mouth'])
/** Skins that are the metal itself. 1: the metal alone. 2: seen from afar, one strip with its bars painted on, which stay dark. */
const RUNS: Record<string, number> = { molten: 1, gridfar: 2, tapmelt: 1 }
/** For a skin of a room: null where nothing runs; else what of the metal it is, and 0 for all that is only lit. */
export const moltenOf = (room: string, skin: string): number | null => (LIT.has(room) ? ((room === 'fire' && RUNS[skin.split('@')[0]]) || 0) : null)
/** More sparks where the metal comes out and where it falls. */
export const sparksWith = (room: string, list: Sparks[]): Sparks[] => (room !== 'fire' ? list : [...list.map((s) => (s.name === 'pour' ? { ...s, count: 150, up: 2.1, spread: 1.5, life: 0.75 } : s.name === 'tap' ? { ...s, count: 110, up: 2.4, spread: 1.3, life: 1.3 } : s))])

/** The ring, the tapping hole's bearing, and where its channel begins; the channels that go out from the ring; the bow to the bell. Metres and degrees from the north over the east (layout.py of the room). */
const RING = 11.46, TAP = 330.3, BACK = 20.75, WAYS = [40, 130, 230, 270, 310, 90, 0], BOW = 15
const rad = (a: number) => (a * Math.PI) / 180, f = (n: number) => n.toFixed(4)
/** How far the metal has come, along the channels, when it reaches the ring at a bearing. */
export const runTo = (a: number) => BACK - RING + Math.abs(((a - TAP + 540) % 360) - 180) * (Math.PI / 180) * RING
const spoke = (a: number, k: number) => `run=spoke(p,vec2(${f(Math.sin(rad(a)))},${f(-Math.cos(rad(a)))}),${f(k > 0 ? 17 : BACK)},${f(k > 0 ? runTo(a) - RING : BACK)},${f(k)},run);`
/** GLSL 3, for the room's program. `channel`: the nearest point of any channel in the plan, how far the metal has come there from the tapping hole, and how far away that is, to the one side or the other. */
export const MOLTEN = `uniform float uMolten;
float hash2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float cloud(vec2 p){vec2 i=floor(p),k=p-i;k=k*k*(3.-2.*k);return mix(mix(hash2(i),hash2(i+vec2(1.,0.)),k.x),mix(hash2(i+vec2(0.,1.)),hash2(i+vec2(1.)),k.x),k.y);}
vec4 spoke(vec3 p,vec2 d,float far,float from,float k,vec4 was){float r=clamp(dot(p.xz,d),${f(RING)},far),w=dot(p.xz,vec2(-d.y,d.x));vec2 q=d*r;float o=distance(p.xz,q);return o<abs(was.w)?vec4(q,from+r*k,w<0.?-o:o):was;}
vec4 channel(vec3 p){float r=max(length(p.xz),.01),a=atan(p.x,-p.z);vec2 d=p.xz/r;float turn=abs(mod(a+${f(rad(360 - TAP))}+3.14159,6.28318)-3.14159);vec4 run=vec4(d*${f(RING)},${f(BACK - RING)}+turn*${f(RING)},r-${f(RING)});
  if(p.x>0.&&p.z<0.&&abs(r-${f(BOW)})<abs(run.w))run=vec4(d*${f(BOW)},${f(runTo(0) + BOW - RING)}+a*${f(BOW)},r-${f(BOW)});
  ${WAYS.map((a) => spoke(a, 1)).join('\n  ')}
  ${spoke(TAP, -1)}
  return run;}
/* with each pour a wave of fresh metal leaves the tapping hole and reaches the mould when the ladle tips */
float wave(float s){float d=fract(uTime/48.)*48.*3.7-s;return d>0.?smoothstep(0.,1.4,d)*exp(-d*.17):0.;}
/* white-hot where it is fresh, orange at the far ends */
float warmth(float s){return .88-.48*smoothstep(15.,46.,s)+.44*wave(s);}
float heat(float s){float t=uTime,w=warmth(s);return w*w*(.90+.10*sin(s*1.9-t*1.5+1.3*sin(s*.7-t*.6))+.06*sin(s*5.3-t*3.1)+.03*sin(t*7.3+s));}
float pouring(){float b=fract(uTime/48.);return smoothstep(.193,.205,b)-smoothstep(.555,.6,b);}
vec3 glows(float h){vec3 c=mix(vec3(.035,.004,0.),vec3(.62,.10,.003),smoothstep(0.,.34,h));c=mix(c,vec3(.95,.42,.004),smoothstep(.30,.56,h));c=mix(c,vec3(1.8,1.2,.04),smoothstep(.52,.78,h));return mix(c,vec3(5.5,4.1,.70),smoothstep(.74,1.,h));}
/* the metal itself, liquid: a hot core in long threads, a thin dark skin that tears and drifts along, orange where the skin opens and by the clay */
vec3 runs(vec3 p,vec3 own){vec4 run=channel(p);float near=1.-smoothstep(.30,.40,abs(run.w))*step(1.,uMolten),w=run.w*near,s=mix(p.x*.7+p.z*.7,run.z,near),T=min(mix(.92,warmth(run.z),near),1.14),x=s-uTime*.62*near,e=min(abs(w)/.24,1.);
  float q=cloud(vec2(x*2.6+3.,w*8.+uTime*.10))-.5,r=cloud(vec2(x*6.1-uTime*.13,w*15.+9.))-.5,a=cloud(vec2(x*2.1+q*1.2,w*7.5+q*1.7+r*.8+7.)),b=cloud(vec2(x*7.5+r*1.2,w*19.+q*2.));
  float n=.72*a+.28*b,lim=.545+.115*T-.18*e*e,skin=smoothstep(lim,lim+.06,n),rim=smoothstep(lim-.10,lim,n)*(1.-skin),core=(1.-.42*pow(e,2.2))*(.95+.05*sin(w*70.+q*9.+x*1.3))-.10*(1.-b);
  float h=(T*core-.20*rim*(1.-.4*T))*(1.-skin*(.80-.18*b)),off=smoothstep(.05,.22,fwidth(run.w));h=mix(h,T*.80,off);
  return glows(clamp(h,0.,1.))*(uMolten>1.5?smoothstep(.10,.45,own.r/max(uGlow.r,1e-3)):1.);}
vec3 one(vec3 l,vec3 e,vec3 n,vec3 v,vec3 base,float rough,float metal){float nl=max(dot(n,l),0.),wrap=.8*nl+.2*max(.5+.5*dot(n,l),0.);vec3 H=normalize(l+v);float al=clamp(rough*rough+.08,.05,1.);return e*(base*wrap*(1.-.65*metal)+mix(vec3(.05),base,metal)*(nl*ggx(al,max(dot(n,H),0.))*seen(al,max(nl,1e-3),max(dot(n,v),.03))*3.14159));}
vec3 molten(vec3 p,vec3 n,vec3 v,vec3 skin,float rough,float metal){
  float low=1.-smoothstep(-2.5,.5,p.y);if(low<=0.)return vec3(0.);
  /* sooty iron takes at least this much of it, so that a black machine shows its shape */
  vec3 base=max(skin,vec3(.09,.083,.076)),tap=vec3(-10.157,-8.45,-17.807);
  vec4 run=channel(p);vec3 to=vec3(run.x,-8.98,run.y)-p;to.y=min(to.y,-.02);float d=length(to),r=length(p.xz);vec3 l=to/d;
  /* within the pit the kerb hides the channel from what stands low */
  float open=r<10.9?mix(.25,1.,smoothstep(-9.,-4.5,p.y)):1.;
  vec3 all=one(l,vec3(1.,.42,.08)*(uLive.x*heat(run.z)*open*(.22-l.y*.78)/(d+.7)*exp(-d*.07)),n,v,base,rough,metal);
  float t=uTime,flick=1.+.10*sin(t*11.)*sin(t*7.7)+.06*sin(t*23.);
  to=tap-p;d=length(to);all+=one(to/d,vec3(1.,.44,.10)*(uLive.y*flick/(d*d+.8)),n,v,base,rough,metal);
  float w=pouring();if(w>0.){to=vec3(13.85,-6.1,0.)-p;d=length(to);all+=one(to/d,vec3(1.,.50,.14)*(uLive.z*w*flick/(d*d+1.2)),n,v,base,rough,metal);}
  /* the great machines in the west stand between two lights: the metal to the north of them and the slit of sky to the south. Black iron shows both along its edges, and so its outline and its working parts. */
  if(p.x<-7.&&p.y>-8.95){float iron=(1.-smoothstep(.10,.30,dot(skin,vec3(.3,.6,.1))))*(1.-smoothstep(-10.,-7.,p.x))*smoothstep(12.5,15.,r)*(1.-smoothstep(20.3,21.2,r))*(1.-smoothstep(-4.6,-3.2,p.y))*(1.-smoothstep(.75,.95,n.y));
    if(iron>0.){float edge=pow(1.-max(dot(n,v),0.),2.2);vec3 m=normalize(normalize(tap-p)+l*.6),sky=vec3(-7.52,-2.85,20.67)-p;float far=dot(sky,sky);sky/=sqrt(far);
      all+=iron*(vec3(1.,.40,.06)*(.05+.55*edge)*max(.25+.75*dot(n,m),0.)*min(heat(run.z),1.2)+vec3(.36,.44,.58)*(.05+.45*edge)*max(.2+.8*dot(n,sky),0.)*(60./(60.+far)));}}
  /* the machines beside the tapping hole's channel: yellow only low down on the side that faces it, dark red above that, and bare iron higher up */
  float by=dot(p.xz,vec2(${f(Math.cos(rad(TAP)))},${f(Math.sin(rad(TAP)))})),beside=(1.-smoothstep(4.,6.5,abs(by)))*smoothstep(12.,13.,r)*(1.-smoothstep(19.8,20.5,r))*step(0.,dot(p.xz,vec2(${f(Math.sin(rad(TAP)))},${f(-Math.cos(rad(TAP)))})))*(1.-smoothstep(.6,.9,n.y));
  float fall=exp(-.3*max(abs(by)-.5,0.)-1.1*max(p.y+8.65,0.));all*=mix(vec3(1.),vec3(fall,fall*sqrt(fall),fall*fall),beside);
  /* past this strength the film turns orange to pink */
  return low*all/(1.+.9*max(all.r,max(all.g,all.b)));}
`
/** How strong: the channel for each metre, the tapping hole, the pour. */
export const LIVE = [8.5, 15, 55] as const
