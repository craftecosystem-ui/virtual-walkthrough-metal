/**
 * Clouds with a body, in two parts.
 * High and far: a ring of heaped clouds round the whole horizon. They stand kilometres away, so nobody walks round them; their volumes are crossed once, in hundreds of steps, on a machine that has the
 * time (scripts/clouds/bake.mjs), and packed as one picture at the sharpness of the screen. It holds no colours but how much of the evening's sun, of the day's sun and of the moon comes through to
 * each point, and how thick the cloud is there: every hour and every weather tints it for itself, and a view costs one look into it.
 * Near and below: the sea of clouds under the bell, on which one looks down from the Last Link, the Lip and the Crown. It is a land of heights, made on the graphics card before the museum opens, and
 * drawn as a surface: a fan of rings round the eye. Its near part goes before the sky, so that the sky beneath it is not reckoned; what lies
 * farther off than 600 m thins out into the painted sea and goes over the sky. Both go from the nearest ring to the farthest: a hidden hill costs nothing. The softness of the crests is vapour some metres deep: from the surface each view looks back toward the eye for the crests it has passed over. What the hour and the weather make of its light is reckoned at the corners of the fan and not at each point of the screen. (Each point
 * first sought its own way over the heights in a few steps: that cost 17 ms on a small graphics card.) Nothing is kept from one picture to the next.
 */
import * as THREE from 'three'
import { bytes } from './again'
import { GIVE, HEAD, raw, type Uniforms } from './glsl'
import { DAY_AT, HOURS, MOON_AT } from './hours'
import type { Tier } from './state'
import { GREY, WEATHER } from './wet'

export const FAR_AT = { fair: '/world/clouds.e28d5371.ktx2', storm: '/world/storm.daf63849.ktx2' } as const
/** The picture of the far clouds goes from the horizon up to here, in radians, and once round. */
export const FAR = { up: 0.63, wide: 8192, high: 820 } as const
/** Metres: how wide the sea is before it repeats, and between which heights it lies. The lowest thing one can see hangs 54 m under the bridge. */
export const SEA = { wide: 2600, from: -330, to: -66 } as const
/** Points of the sea across, how fine its fan is (the angle between two of its rays, in radians), and in how many steps at the most each point of the screen looks back toward the eye for the crests in between. */
export const SIZES: Record<Tier, { across: number; fine: number; back: number }> = { low: { across: 1024, fine: 0.0105, back: 28 }, medium: { across: 1024, fine: 0.0085, back: 36 }, high: { across: 2048, fine: 0.007, back: 48 } }
/** Which qualities have clouds with a body. Where it says no, the sky is the painted one, as it was before them, and nothing of them is fetched or made. */
export const CLOUDS: Record<Tier, boolean> = { low: true, medium: true, high: true }
const GRAIN = 32, PEAKS = 128, n = (x: number) => { const s = String(+x.toFixed(6)); return /[.e]/.test(s) ? s : `${s}.` }, v3 = (a: readonly number[]) => `vec3(${a.map(n).join(',')})`
/** The evening's sun stands three degrees high; the light that reaches the clouds comes from a wide glow over it. */
export const GOLD_AT = ((az: number, el: number) => [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)] as const)((292 * Math.PI) / 180, (13 * Math.PI) / 180)

/** What the graphics card holds of it, with the smaller sizes of each picture, in bytes. */
export const weightOf = (tier: Tier) => Math.round((SIZES[tier].across ** 2 * (2 + 4) + FAR.wide * FAR.high) * (4 / 3) + GRAIN ** 3 * 4 * (8 / 7) + PEAKS ** 2 * 8)

export const NOISE = `
vec3 hash3(vec3 p){uvec3 q=uvec3(ivec3(p)+4096)*uvec3(1597334673u,3812015801u,2798796415u);uint h=(q.x^q.y^q.z)*1597334673u;return vec3(uvec3(h,h*3812015801u,h*2798796415u)>>8)/16777215.;}
float soft(vec3 p,float per){vec3 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.);float s=0.;for(int k=0;k<8;k++){vec3 o=vec3(k&1,(k>>1)&1,(k>>2)&1),g=hash3(mod(i+o,per))*2.-1.,w=mix(1.-u,u,o);s+=dot(g,f-o)*w.x*w.y*w.z;}return s;}
/** One minus the square of the way to the nearest of many points: round heaps with sharp valleys between them. */
float heap(vec3 p,float per){vec3 i=floor(p),f=p-i;float m=1.;for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 o=vec3(x,y,z),q=o+hash3(mod(i+o,per)+31.)-f;m=min(m,dot(q,q));}return 1.-m;}
/** The same on a plane, and its valleys are rounded: a fold as sharp as in paper is not found in a cloud. */
float mound(vec2 p,float per,float z){vec2 i=floor(p),f=p-i;float s=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(x,y),q=o+hash3(vec3(mod(i+o,per),z)+31.).xy-f;s+=exp(-9.*dot(q,q));}return 1.+log(s+1e-5)/9.;}
float puff(vec3 p,float per){return 1.-sqrt(1.-heap(p,per));}
`
const VS = `${HEAD}in vec3 position;out vec2 q;void main(){q=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`
/** The heights are kept as what they are more or less than this one, near which the crests lie: half a float is fine enough only near nothing, and its steps would be seen as rings on a hump. */
const CREST = 0.72, LEVEL = n(-SEA.from - CREST * (SEA.to - SEA.from))
const W = n(SEA.wide), TALL = n(SEA.to - SEA.from)
/** The height of the sea, from nothing to one, less CREST: long swells, and heaps upon heaps upon heaps. */
const HEIGHT = `${HEAD}in vec2 q;out vec4 o;${NOISE}
void main(){vec3 p=vec3(q,0.);float s=soft(p*3.+vec3(.3,.7,.5),3.)*.50+soft(p*7.+vec3(.1,.4,.5),7.)*.50;vec3 w=vec3(soft(p*11.+.5,11.),soft(p*11.+vec3(.5,.2,.7),11.),0.)*.016;p+=w;
float a=mound(p.xy*9.,9.,1.),b=mound(p.xy*22.,22.,2.),c=mound(p.xy*51.,51.,3.),e=mound(p.xy*113.,113.,4.);
o=vec4(clamp(.42+s+(a-.80)*.62+(b-.80)*.33*(.3+a)+(c-.80)*.17*(.3+b)+(e-.80)*.07*(.3+c),0.,1.)-${n(CREST)});}`
/** How much of three lights comes to each point of the sea past the heaps before it, and how open it lies. */
const LIGHT = `${HEAD}in vec2 q;out vec4 o;uniform sampler2D uSeaH;
float lit(vec3 l,float soft_,float turn){float h=textureLod(uSeaH,q,0.).r*${TALL},m=1.,s=5.;for(int i=0;i<20;i++){vec2 u=q+l.xz*s/${W};float k=h+l.y*s-textureLod(uSeaH,u,clamp(log2(s*.012),0.,4.)).r*${TALL};m=min(m,.5+k/(s*soft_+2.));s*=1.24;}
float b=0.;for(int k=0;k<2;k++){float r=k==0?9.:42.,m_=k==0?2.:4.;vec2 e=vec2(r/${W},0.);vec3 g=normalize(vec3(textureLod(uSeaH,q-e.xy,m_).r-textureLod(uSeaH,q+e.xy,m_).r,2.*r/${TALL},textureLod(uSeaH,q-e.yx,m_).r-textureLod(uSeaH,q+e.yx,m_).r));b+=(dot(g,l)-l.y)*(k==0?.45:1.05);}/* the sunny side and the shady side, of the small heaps and of the great ones */
return mix(.22,1.,smoothstep(-.35,1.,m))*clamp(.54+b*turn,.10,1.);}
void main(){float h=textureLod(uSeaH,q,0.).r,a=0.;for(int i=2;i<7;i++)a+=h-textureLod(uSeaH,q,float(i)).r;o=vec4(lit(${v3(GOLD_AT)},.55,1.),lit(${v3(DAY_AT)},.62,1.9),lit(${v3(MOON_AT)},.60,1.2),clamp(${n(0.1 + CREST * 0.75)}+h*.75+a*.30,0.,1.));}`
/** The highest crest of each small square of the sea, and from it the highest one within REACH squares round it: where a view passes above that, there is no vapour on its way, and one look saves many. */
const REACH = [1, 3, 8, 20] as const, FREE = REACH.map((k) => n((k * SEA.wide) / PEAKS / 1.1 - 2))
const PEAK = (k: number) => `${HEAD}in vec2 q;out vec4 o;uniform sampler2D uSeaH;void main(){ivec2 a=ivec2(q*${n(PEAKS)})*${k};float m=-9.;for(int y=-1;y<=${k};y++)for(int x=-1;x<=${k};x++)m=max(m,texelFetch(uSeaH,(a+ivec2(x,y))&${k * PEAKS - 1},0).r);o=vec4(m);}`
const ROUND = `${HEAD}in vec2 q;out vec4 o;uniform sampler2D uPeak;void main(){ivec2 a=ivec2(q*${n(PEAKS)});vec4 m=vec4(-9.);for(int y=-${REACH[3]};y<=${REACH[3]};y++)for(int x=-${REACH[3]};x<=${REACH[3]};x++){float h=texelFetch(uPeak,(a+ivec2(x,y))&${PEAKS - 1},0).r;int r=max(abs(x),abs(y));m=max(m,mix(vec4(-9.),vec4(h),vec4(lessThanEqual(ivec4(r),ivec4(${REACH.join(',')})))));}o=m;}`
export const FINE = `${HEAD}in vec2 q;out vec4 o;uniform float uH;${NOISE}void main(){vec3 p=vec3(q,uH);o=vec4(puff(p*4.,4.)*.55+puff(p*8.,8.)*.30+puff(p*16.,16.)*.15);}`

/** The light of a far cloud. Needs HOURS, WEATHER and GREY. */
const LIT = `
const vec3 GOLD_=${v3(GOLD_AT)},DAY_=${v3(DAY_AT)},MOON_=${v3(MOON_AT)};
/** l: the three lights; h: how open to the sky the place lies. */
vec3 cloudLight(vec3 d,vec3 l,float h){
  float g=max(dot(d,GOLD_),0.),y=max(dot(d,DAY_),0.),m=max(dot(d,MOON_),0.),side=.5+.5*dot(normalize(d.xz+1e-4),normalize(GOLD_.xz));
  vec3 c=vec3(1.22,.56,.25)*(.55+1.5*g*g*g*g*g*g)*l.x+mix(vec3(.040,.038,.078),vec3(.165,.118,.160),h)*mix(.8,1.35,side);
  if(uHours.x>0.)c=mix(c,vec3(.050,.063,.088)*(.55+2.6*pow(m,7.))*l.z+mix(vec3(.0040,.0056,.0105),vec3(.0095,.0130,.0235),h),uHours.x);
  if(uHours.y>0.)c=mix(c,vec3(.80,.765,.70)*(.86+.7*pow(y,9.))*l.y+mix(vec3(.060,.088,.145),vec3(.165,.215,.305),h),uHours.y);
  if(uCloudy>0.){float r=dot(l,mix(mix(vec3(1.,0.,0.),vec3(0.,0.,1.),uHours.x),vec3(0.,1.,0.),uHours.y));vec3 k=greyAt(4.)*mix(.36,3.6,pow(r,1.6))*mix(1.,.72,uHours.y);
    if(uStorm.z>0.){/* each cloud is lit from the side on which the bolt stands: the three lights it knows are weighed by how near they lie to that side */
      vec3 b=uBolt.xyz-d*.96;float far=length(b);b/=max(far,1e-3);vec3 w=pow(max(.5+.5*vec3(dot(b,GOLD_),dot(b,DAY_),dot(b,MOON_)),0.),vec3(4.));float s=dot(l,w)/(w.x+w.y+w.z+1e-4);k+=vec3(.60,.72,.96)*uStorm.z*(.07+1.05*exp(-far*1.9))*(.22+1.10*s);}
    else k+=uStorm.x*(1.-max(uHours.x,uHours.y))*(vec3(.0170,.0148,.0232)*(.65*l.y+l.z+.5*h)+vec3(.036,.0165,.0105)*exp(-max(d.y,0.)*10.)*side*side*(.30+l.z));/* a storm by evening: grey and violet folds in the dark body, and at its foot the last glow */
    c=mix(c,k,min(uCloudy*1.04,1.));}
  return c;}
`
/** The far clouds. Needs LIT and `uTime`. How far apart two neighbouring points of the picture look is reckoned from the lens (`Lens`) and never asked of the graphics card (`fwidth`, or a plain `texture`): behind a choice that not all four points of a block share it has no answer, wherever the question is written, and the upper edge of these clouds was a dashed bright line. Their cover also ends a little below that edge. */
const FARS = `
uniform sampler2D uFar;uniform vec3 uAcross;uniform vec3 uUpward;uniform vec3 uFore;
vec3 farClouds(vec3 c,vec3 d){
  float e=asin(d.y);if(uClouds.x<=0.||e>${n(FAR.up)})return c;
  float turn=.02*sin(uTime*.0028),wide=max(dot(d,uFore),0.)*length(abs(uAcross-d*dot(d,uAcross))+abs(uUpward-d*dot(d,uUpward))),lod=log2(max(wide*${n(FAR.wide / (2 * Math.PI) / Math.SQRT2)},1.));vec4 q=textureLod(uFar,vec2(atan(d.x,-d.z)*.1591549+turn,e/${n(FAR.up)}),lod);q*=1.-smoothstep(${n(FAR.up * 0.975)},${n(FAR.up * 0.995)},e);if(q.a<.004)return c;
  vec3 l=q.rgb*q.rgb/q.a;float far=1400./max(d.y,.01),clear=exp(-pow(far/mix(24000.,mix(9000.,17000.,uStorm.x),uRain),2.))*uClouds.x*mix(1.,mix(.45,.95,uStorm.x),uCloudy);return mix(c,cloudLight(d,l,clamp(dot(l,vec3(.45)),0.,1.)),q.a*clear);}
vec3 clouded(vec3 c,vec3 d){return d.y>.002?farClouds(c,d):c;}
/** The low clouds that are painted into the evening's picture would stand as smudges at the feet of these: what is darker there than the sky a little to both sides takes its light. */
vec3 plain(vec3 d,vec3 k){float e=degrees(asin(clamp(d.y,-1.,1.))),w=uClouds.x*(1.-max(uHours.x,uHours.y))*smoothstep(-.3,.5,e)*(1.-smoothstep(9.,14.,e));if(w<=0.)return k;vec3 n=vec3(0.);for(int i=0;i<3;i++){float a=.15+.10*float(i),x=cos(a),y=sin(a);n=max(n,.5*(textureLod(uSky,vec3(d.x*x-d.z*y,d.y,d.x*y+d.z*x),2.).rgb+textureLod(uSky,vec3(d.x*x+d.z*y,d.y,d.z*x-d.x*y),2.).rgb));}return mix(k,max(k,n),w);}
`
/** The sky's program with the far clouds, before all that shines behind them. */
export function skyWith(fs: string): string {
  const put = (a: string, b: string) => { if (fs.split(a).length !== 2) throw new Error(`the sky has changed: ${a}`); fs = fs.replace(a, () => b) }
  put('uniform samplerCube uSky;', 'uniform samplerCube uSky;uniform vec2 uClouds;'); put('\nvec3 veil(', `${LIT}${FARS}\nvec3 veil(`); put('vec3 k=texture(uSky,d).rgb;', 'vec3 k=plain(d,texture(uSky,d).rgb);')
  put('smoothstep(1.5,8.,e)*.8*picture', 'mix(smoothstep(1.5,8.,e),smoothstep(8.,14.,e),uClouds.x)*.8*picture'); put('\no=give(c);}', '\nc=clouded(c,d);\no=give(c);}'); return fs
}

/** How far the sea goes and from where on it thins out, how deep under the eye the fan is laid out for, and into how many parts it is cut: only those before the eye are drawn. */
const END = 4300, THIN = 600, UNDER = 90, PARTS = 16, LONG = 1.6, CUTS = 3
/** Into how many a ring of one part of the fan is cut. */
const acrossOf = (tier: Tier) => Math.ceil((2 * Math.PI) / PARTS / SIZES[tier].fine)
/** The colour of a point of the sea is vS times its share of light, and vLow, and vHigh times how open it lies: the hour, the weather and the way one looks are all in these three. */
/** How coarsely the heights are read at a place of the sea, by how far apart the points of the fan stand there: r is its way from the eye over the ground. */
const coarse = (tier: Tier) => `float coarse(float r){return max(log2(${n((SIZES[tier].fine * SIZES[tier].across) / SEA.wide)}*sqrt(r*r+${n(UNDER ** 2)}))-.8,0.);}`
const SEA_AT = `vec2 seaAt(vec2 p){vec2 w=p+vec2(uTime*1.5,uTime*.5)*(1.+1.6*uStorm.x);return (w+95.*sin(w.yx*.00083+vec2(0.,1.7)))/${W};}`
const SEA_VS = (tier: Tier) => `${HEAD}in vec2 aAt;uniform mat4 viewMatrix;uniform mat4 projectionMatrix;uniform vec3 cameraPosition;uniform float uTime;uniform float uAbove;uniform float uPart[${PARTS}];uniform sampler2D uSeaH;uniform samplerCube uSky;uniform float uSkyOn;
out vec3 vP;out vec2 vU;out vec3 vS;out vec3 vLow;out vec3 vHigh;out vec3 vW;out vec4 vAir;out float vThin;${HOURS}${WEATHER}${GREY}
const vec3 GOLD_=${v3(GOLD_AT)},DAY_=${v3(DAY_AT)},MOON_=${v3(MOON_AT)};
${SEA_AT}
${coarse(tier)}
void main(){if(uAbove>.5){gl_Position=vec4(2.,2.,2.,1.);return;}
float r=aAt.x,a=mod(aAt.y+uPart[gl_InstanceID],${n(PARTS)})*${n((2 * Math.PI) / PARTS)},/* two neighbours reckon their common ray from the same number, or points would stay open between them */l=coarse(r);vec2 p=cameraPosition.xz+vec2(sin(a),-cos(a))*r;vU=seaAt(p);
float h=textureLod(uSeaH,vU,l).r;
vP=vec3(p.x,h*${TALL}-${LEVEL},p.y);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
vec3 d=vP-cameraPosition;float t=length(d);d/=t;float wet=uRain*smoothstep(${n(THIN)},1800.,r);vThin=(1.-smoothstep(${n(THIN)},${n(END)},r))*(1.-.5*wet);
float y=max(dot(d,DAY_),0.),m=max(dot(d,MOON_),0.),q=max(dot(d,GOLD_),0.),side=.5+.5*dot(normalize(d.xz+1e-4),normalize(GOLD_.xz)),x=max(uHours.x,uHours.y);
vS=vec3(1.22,.56,.25)*(.55+1.5*pow(q,6.))*mix(.60,1.12,side);vLow=vec3(.040,.038,.078)*mix(.8,1.35,side);vHigh=vec3(.125,.080,.082)*mix(.8,1.35,side);vW=vec3(1.,0.,0.);
if(uHours.x>0.){vS=mix(vS,vec3(.050,.063,.088)*(.55+2.6*pow(m,7.)),uHours.x);vLow=mix(vLow,vec3(.0040,.0056,.0105),uHours.x);vHigh=mix(vHigh,vec3(.0055,.0074,.0130),uHours.x);vW=mix(vW,vec3(0.,0.,1.),uHours.x);}
if(uHours.y>0.){vS=mix(vS,vec3(.80,.765,.70)*(.86+.7*pow(y,9.))*.66,uHours.y);vLow=mix(vLow,vec3(.060,.088,.145),uHours.y);vHigh=mix(vHigh,vec3(.105,.127,.160),uHours.y);vW=mix(vW,vec3(0.,1.,0.),uHours.y);}
vec3 tint=mix(vec3(.92,.86,.80),vec3(.86),x),air=mix(vec3(.30,.18,.13),textureLod(uSky,vec3(d.x,-.03,d.z),log2(float(textureSize(uSky,0).x)/12.)).rgb,uSkyOn);air=mix(mix(air,vec3(.0110,.0170,.0330),uHours.x),vec3(.27,.36,.49),uHours.y);
if(uCloudy>0.){float w=min(uCloudy*1.04,1.);vec3 k=greyAt(4.);vS=mix(vS,k*1.05,w);vLow=mix(vLow,k*.24,w);vHigh=mix(vHigh,k*.86,w);air=mix(air,greyAt(0.)*(1.+3.*uStorm.z),w);
if(uStorm.z>0.){/* the side on which the bolt stands is the lit one */vec3 b=uBolt.xyz-d*.96;float far=length(b);b/=max(far,1e-3);vec3 u=pow(max(.5+.5*vec3(dot(b,GOLD_),dot(b,DAY_),dot(b,MOON_)),0.),vec3(4.)),z=vec3(.60,.72,.96)*uStorm.z*(.07+1.05*exp(-far*1.9));vW=mix(vW,u/(u.x+u.y+u.z+1e-4),min(uStorm.z,1.));vS+=z*1.1;vLow+=z*.22;}}
vS*=tint;vLow*=tint;vHigh*=tint;vAir=vec4(air,mix(.10,.44,smoothstep(80.,${n(THIN)},t))*(uRain-wet));/* the rain's grey close by; farther off the sky itself shines through */}`
/** The body of the sea, and over it the vapour of the crests, some metres deep, which veils what one sees past them: from the surface each view goes back toward the eye, in steps that are even in the picture and not in metres, and gathers what it passes through: the lower over the sea, the denser. Nothing is decided on the way (whether there is a crest, and where), for each such choice would tear the vapour somewhere. */
const SEA_FS = (tier: Tier) => `${HEAD}in vec3 vP;in vec2 vU;in vec3 vS;in vec3 vLow;in vec3 vHigh;in vec3 vW;in vec4 vAir;in float vThin;out vec4 o;uniform vec2 uHours;uniform float uRain;uniform vec4 uStorm;uniform float uTime;uniform vec3 cameraPosition;uniform sampler2D uSeaH;uniform sampler2D uSeaL;uniform sampler2D uSeaM;uniform sampler3D uFineV;${GIVE}
${SEA_AT}
${coarse(tier)}
vec3 colour(float b,float h){return vS*b*(1.+.636*h*uHours.y)+vLow+vHigh*h;}
void main(){vec3 q=vP+vec3(uTime*1.7,0.,uTime*.6);float k=texture(uFineV,q/90.).r*.62+texture(uFineV,q/23.).r*.38;
vec3 d=vP-cameraPosition;float t=length(d),far=smoothstep(350.,1400.,t);d/=t;
vec4 l=mix(mix(texture(uSeaL,vU,.4+.9*far),texture(uSeaL,vU,3.4),.40),textureLod(uSeaL,vU,6.),.36*far);/* light goes a way under the skin before it comes out again; farther off its rims grow wide and weak and the hollows fill, or they would be thin lines as on folded cloth */
vec3 c=mix(colour(dot(l.rgb,vW)*(.62+.90*k),min(l.a*(.60+.95*k),1.)),vAir.rgb,vAir.a);
float near=max((${n(SEA.to + 9.1)}-cameraPosition.y)/min(d.y-.0208,-.004),20.);/* nearer to the eye no crest can reach the view with its vapour */if(near<t*.97){float flat_=length(d.xz),f=min(1.-clamp(1.6*(7./t+.016),.032,.2),pow(near/t,1./${n(SIZES[tier].back)}))/* no step is much finer than the vapour is deep */,x=t,x1=t;vec2 u=seaAt(cameraPosition.xz+d.xz*near),to=(vU-u)/(t-near),bend=(seaAt(cameraPosition.xz+d.xz*.5*(near+t))-.5*(u+vU))*4./((t-near)*(t-near));/* the sea drifts in wide bows */
#define AT(q) (u+((q)-near)*(to+bend*(t-(q))))
#define GAP(q) (cameraPosition.y+d.y*(q)+${LEVEL}-textureLod(uSeaH,AT(q),coarse((q)*flat_)).r*${TALL})
float down=log2(f),clear=0.,g_=0.;
for(int i=0;i<${SIZES[tier].back};){if(x1<near)break;float y=x*f;
{vec4 m=textureLod(uSeaM,AT(y),0.);float a=(cameraPosition.y+d.y*y+${LEVEL}-1.3*(7.+y*.016))/${TALL},free=a>m.w?${FREE[3]}:a>m.z?${FREE[2]}:a>m.y?${FREE[1]}:a>m.x?${FREE[0]}:-1.;
if(free>0.){/* so far round the view passes above every crest: on to the last step within it, for nothing would be gathered */int k=1+int(log2(clamp(1.-free/(flat_*y)+.032,1e-3,1.))/down);x*=exp2(down*float(k));i+=k;x1=x;clear=g_=1.3;continue;}}
i++;float g=GAP(y)/(7.+y*.016);/* where the view may touch a crest on this step, it is cut into short ones: else one view meets the crest's middle and the next one its rim, and its edge is torn into upright streaks */bool by=g+g_-(x-y)*(abs(d.y)+.9)/(7.+y*.016)<2.6;int many=by?${CUTS}:1;float part=by?pow(f,1./${n(CUTS)}):f;
for(int j=1;j<=many;j++){x*=part;float deep=7.+x*.016;g_=j<many?GAP(x)/deep:g;
if(g_<1.3){float v=clamp(1.-g_+(textureLod(uFineV,(cameraPosition+d*x)/75.,0.).r-.5)*.6,0.,1.),z=1.-exp(-1.5*v*v*(x1-x)/deep*smoothstep(0.,.8,clear-g_));
if(z>.003){vec4 e=textureLod(uSeaL,AT(x),coarse(x*flat_)+1.);c=mix(c,mix(colour(dot(max(e.rgb*.9,vec3(.30)),vW),e.a),vAir.rgb,vAir.a),z);}}
clear=max(min(g_,1.3),clear-.22*(x1-x)/deep);/* how free the view was a little farther on: only what stands out before a hollow has vapour, and a ridge along which one looks has none, or it would be a bright crease */
x1=x;}}}
o=vec4(give(c).rgb,vThin);}`
/** One part of the fan, its points by their way from the eye and by how far they stand from one side of the part to the other: rings from the nearest to the farthest, so that a hill hides what lies behind it before that is reckoned; their triangles look up. */
export function fanOf(tier: Tier, last: boolean) {
  const k = SIZES[tier].fine, across = acrossOf(tier), all = Math.asinh(END / UNDER), at0 = Math.asinh(THIN / UNDER), [from, to] = last ? [at0, all] : [0, at0], rings = Math.ceil((to - from) / (k * LONG)), at = new Float32Array((rings + 1) * (across + 1) * 2), index = new Uint16Array(rings * across * 6)
  for (let i = 0, m = 0; i <= rings; i++) for (let j = 0; j <= across; j++) { at[m++] = i === (last ? 0 : rings) ? THIN : UNDER * Math.sinh(from + (i / rings) * (to - from)); at[m++] = j / across }
  for (let q = 0, m = 0; q < rings; q++) for (let j = 0, i = q; j < across; j++) { const a = i * (across + 1) + j, b = a + across + 1; index.set([a, a + 1, b, b, a + 1, b + 1], m); m += 6 }
  return { at, index }
}
/** Which parts of the fan the eye can see, counted from the north to the east. */
export function partsBefore(camera: THREE.Camera, out: number[]): number {
  const eye = new THREE.Vector3(), v = new THREE.Vector3(), m = camera.projectionMatrixInverse; eye.setFromMatrixPosition(camera.matrixWorld); const way = (x: number, y: number) => v.set(x, y, 0.5).applyMatrix4(m).applyMatrix4(camera.matrixWorld).sub(eye).normalize()
  way(0, 0); const mid = Math.atan2(v.x, -v.z); let lo = 0, hi = 0, low = 1; const down = v.set(0, -1, 0).transformDirection(camera.matrixWorldInverse), foot = down.z < 0 && Math.abs((down.x / -down.z) * camera.projectionMatrix.elements[0]) <= 1.05 && Math.abs((down.y / -down.z) * camera.projectionMatrix.elements[5]) <= 1.05
  for (const [x, y] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]] as const) { way(x, y); low = Math.min(low, v.y); let a = Math.atan2(v.x, -v.z) - mid; a -= 2 * Math.PI * Math.round(a / (2 * Math.PI)); lo = Math.min(lo, a); hi = Math.max(hi, a) }
  if (low > -0.012 && !foot) return 0
  let k = 0; const half = Math.PI / PARTS + 0.03; for (let i = 0; i < PARTS; i++) { let a = ((i + 0.5) * 2 * Math.PI) / PARTS - mid; a -= 2 * Math.PI * Math.round(a / (2 * Math.PI)); if (foot || hi - lo > Math.PI || (a > lo - half && a < hi + half)) out[k++] = i } return k
}

/** What one point of the drawn picture is wide and high, as two ways across the view, and the way the eye looks. */
export class Lens {
  readonly uniforms = { uAcross: { value: new THREE.Vector3() }, uUpward: { value: new THREE.Vector3() }, uFore: { value: new THREE.Vector3() } }
  /** `w`, `h`: the points that are really drawn, of the screen, of a mirror or of a panorama. */
  set(camera: THREE.Camera, w: number, h: number) { const { uAcross, uUpward, uFore } = this.uniforms, p = camera.projectionMatrix.elements; camera.matrixWorld.extractBasis(uAcross.value, uUpward.value, uFore.value); uAcross.value.normalize().multiplyScalar(2 / (p[0] * w)); uUpward.value.normalize().multiplyScalar(2 / (p[5] * h)); uFore.value.normalize().negate() }
}

export type Kind = 'fair' | 'storm'
const NONE = new THREE.Vector2(0, 0)
/** Makes the sea, a strip in each step, and hands it out when it is whole. */
export class Clouds {
  /** x: the far clouds, y: the sea below. */
  readonly shown = new THREE.Vector2(0, 0)
  readonly lens = new Lens()
  readonly uniforms: Uniforms = { ...this.lens.uniforms, uFar: { value: null }, uSeaH: { value: null }, uSeaL: { value: null }, uSeaM: { value: null }, uFineV: { value: null }, uClouds: { value: this.shown } }
  whole = false
  /** Whether the next picture has clouds. They are left out only of one that nobody sees, under the cover; how far they have come in goes on beside it, so that they are whole in the first picture that is seen. */
  drawn(on: boolean) { this.uniforms.uClouds.value = on ? this.shown : NONE }
  /** Whether walls hide the sea from the eye (walled.ts). It stays made and ready, and none of its parts is drawn. */
  walled?: boolean
  /** The sea as a surface: its near part before the sky, its last stretch right after it and before all that one looks through. */
  surface(u: Uniforms): THREE.Mesh[] {
    const parts = Array.from({ length: PARTS }, () => 0), own = { ...u, ...this.uniforms, uPart: { value: parts } }, over = { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } as const
    return ([['sea of clouds', false, 9.5], ['sea of clouds, far', true, 10.5]] as const).map(([name, last, order]) => {
      const { at, index } = fanOf(this.tier, last), g = new THREE.InstancedBufferGeometry(); g.setAttribute('aAt', new THREE.BufferAttribute(at, 2)); g.setIndex(new THREE.BufferAttribute(index, 1)); g.instanceCount = 0
      const m = raw(SEA_VS(this.tier), SEA_FS(this.tier), own, last ? over : {}), mesh = new THREE.Mesh(g, m)
      mesh.name = name; mesh.frustumCulled = false; mesh.renderOrder = order; mesh.onBeforeRender = (_gl, _s, camera) => { g.instanceCount = !this.walled && (this.uniforms.uClouds.value as THREE.Vector2).y > 0 ? partsBefore(camera, parts) : 0; m.uniformsNeedUpdate = true }; return mesh
    })
  }
  private made: THREE.WebGLRenderTarget[] = []
  private left: (() => void)[] = []
  private quad: THREE.Mesh
  private s = new THREE.Scene()
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  constructor(gl: THREE.WebGLRenderer, private tier: Tier, private storm: { value: THREE.Vector4 }) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); this.quad = new THREE.Mesh(g); this.quad.frustumCulled = false; this.s.add(this.quad)
    const o = { depthBuffer: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, colorSpace: THREE.NoColorSpace } as const, w = SIZES[tier].across
    const fine = new THREE.WebGL3DRenderTarget(GRAIN, GRAIN, GRAIN, { ...o, format: THREE.RGBAFormat, type: THREE.UnsignedByteType }); fine.texture.wrapR = THREE.RepeatWrapping
    const height = new THREE.WebGLRenderTarget(w, w, { ...o, format: THREE.RedFormat, type: THREE.HalfFloatType }), light = new THREE.WebGLRenderTarget(w, w, { ...o, format: THREE.RGBAFormat, type: THREE.UnsignedByteType }); light.texture.anisotropy = height.texture.anisotropy = 1; this.made.push(fine, height, light)
    for (const t of this.made) { gl.initRenderTarget(t); t.texture.generateMipmaps = false } /* the smaller sizes are made once, after the last strip */
    const mk = (fs: string, u: Uniforms = {}) => raw(VS, fs, { uH: { value: 0 }, ...u }, { depthTest: false, depthWrite: false }), draw = (t: THREE.WebGLRenderTarget, m: THREE.RawShaderMaterial, last: boolean, layer = 0) => { t.texture.generateMipmaps = last; this.quad.material = m; const was = gl.autoClear; gl.autoClear = false; gl.setRenderTarget(t, layer); gl.render(this.s, this.cam); gl.setRenderTarget(null); gl.autoClear = was; if (last) m.dispose() }
    const grain = mk(FINE); for (let k = 0; k < GRAIN; k += 8) this.left.push(() => { for (let i = k; i < k + 8; i++) { grain.uniforms.uH.value = (i + 0.5) / GRAIN; draw(fine, grain, i === GRAIN - 1, i) } })
    const STRIPS = 16; for (const [t, m] of [[height, mk(HEIGHT)], [light, mk(LIGHT, { uSeaH: { value: height.texture } })]] as const) for (let k = 0; k < STRIPS; k++) this.left.push(() => { t.scissorTest = true; t.scissor.set(0, (w / STRIPS) * k, w, w / STRIPS); draw(t, m, k === STRIPS - 1); t.scissorTest = false })
    const bare = { ...o, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, type: THREE.HalfFloatType } as const, peak = new THREE.WebGLRenderTarget(PEAKS, PEAKS, { ...bare, format: THREE.RedFormat }), peaks = new THREE.WebGLRenderTarget(PEAKS, PEAKS, { ...bare, format: THREE.RGBAFormat }), plainly = (t: THREE.WebGLRenderTarget, m: THREE.RawShaderMaterial) => { draw(t, m, false); m.dispose() }; this.made.push(peaks)
    this.left.push(() => { plainly(peak, mk(PEAK(w / PEAKS), { uSeaH: { value: height.texture } })); plainly(peaks, mk(ROUND, { uPeak: { value: peak.texture } })); peak.dispose() }); this.uniforms.uSeaM.value = peaks.texture
    this.uniforms.uFineV.value = fine.texture; this.uniforms.uSeaH.value = height.texture; this.uniforms.uSeaL.value = light.texture
  }
  /** Another few strips. Shown only when nothing is missing, and then at once: until then the museum has its lid on. */
  step(many = 4) { if (this.whole) return true; for (let k = 0; k < many; k++) this.left.shift()?.(); if (!this.left.length) { this.whole = true; this.shown.y = 1; this.quad.geometry.dispose() } return this.whole }
  private unpack: ((b: ArrayBuffer) => Promise<THREE.Texture>) | null = null
  private next: { kind: Kind; t: THREE.Texture | null } | null = null
  kind: Kind | null = null
  private get wanted(): Kind { return this.storm.value.x > 0 ? 'storm' : 'fair' }
  /** Whether nothing of the clouds is on its way. */
  get still() { return this.whole && this.kind === this.wanted && this.shown.x === 1 }
  bring(unpack: (b: ArrayBuffer) => Promise<THREE.Texture>) { this.unpack = unpack; return this.fetch(this.wanted) }
  private async fetch(kind: Kind) {
    const own: { kind: Kind; t: THREE.Texture | null } = { kind, t: null }; this.next = own
    try { const b = await bytes(FAR_AT[kind]), t = await this.unpack!(b); if (this.gone || this.next !== own) t.dispose(); else own.t = t } catch (x) { console.warn('[metal] clouds', x) }
  }
  /** The packed picture of the far clouds. */
  far(t: THREE.Texture, kind: Kind) { const u = this.uniforms.uFar; (u.value as THREE.Texture | null)?.dispose(); t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; u.value = t; this.kind = kind; this.next = null }
  /** Once a picture. Fair clouds and those of a storm are never on the card together nor over each other: the ones go into the covered sky, and out of it come the others. */
  fade(dt: number) {
    const to = this.wanted; if (this.unpack && this.kind !== to && this.next?.kind !== to) void this.fetch(to)
    if (this.kind === to) { if (this.shown.x < 1) this.shown.x = dt ? Math.min(1, this.shown.x + dt / 1.5) : 1; return }
    this.shown.x = this.kind && dt ? Math.max(0, this.shown.x - dt / 1.5) : 0; if (this.shown.x === 0 && this.next?.kind === to && this.next.t) this.far(this.next.t, to)
  }
  private gone = false
  dispose() { this.gone = true; this.next?.t?.dispose(); for (const t of this.made) t.dispose(); (this.uniforms.uFar.value as THREE.Texture | null)?.dispose(); this.made.length = this.left.length = 0 }
}
