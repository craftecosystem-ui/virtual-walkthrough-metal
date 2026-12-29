import { finished } from '../sutradhar/light'
import * as THREE from 'three'
import { MOMENT_DROPS, MOMENT_GOLD } from './wake'
import { PANED } from './panes'
import { POLISH } from './polish'
import { ROWS_ON } from './rowson'
import { MERGED, TEXELS } from './beams'
import { OVER } from './wet'
import { GIVE, HAZE, HEAD, raw, type Uniforms, ONLY } from './glsl'
import { gleamDefines, gleaming, gleamUniforms, type Gleam } from './gleam'
import { EMBERS } from './keys/motion'
import { LIVE, MOLTEN } from './molten'
import { THROWN } from './thrown'
import { TREMBLE } from './keys/tremble'
import { WAVES_FS, WAVES_VS } from './waves'
import { VAGUE_GLSL } from './vague'
import { RING_GLSL } from './ring'
import { HEAVENS } from './heavens'
import { POSTS, SLOWS } from './soft'

/** One round lamp in the middle of a room that shines only down, mirrored where it is and not where a panorama saw it. The packer takes it out of the panoramas. The floor under it does not mirror it: from the door its image lay on the way in as a burnt white spot. */
export const DISC = `
uniform vec4 uTorch;
float ggx(float a,float nh){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/max(3.14159*d*d,1e-5);}
float seen(float a,float nl,float nv){float k=a*.5+.0005;return .25/((nl*(1.-k)+k)*(nv*(1.-k)+k));}
#ifdef DISC
uniform vec4 uDisc;uniform vec3 uDiscTone;
vec3 disc(vec3 p,vec3 r,float al){
  vec3 c=uDisc.xyz-p;float h=max(r.y,1e-3),t=c.y/h,R=uDisc.w;if(c.y<.02||r.y<=0.)return vec3(0.);
  vec2 q=c.xz-r.xz*t;float b=max(4.*al*t/sqrt(h),.004*t),e=length(q);return uDiscTone*((1.-smoothstep(R-b,R+b,e))*R*R/(R*R+.1*b*b));
}
vec3 discOn(vec3 p,vec3 n){vec3 c=uDisc.xyz-p;float d2=max(dot(c,c),.04);return uDiscTone*(uDisc.w*uDisc.w*max(c.y,0.)*max(dot(n,c),0.)/(d2*d2));}
float dull(float r){return smoothstep(.2,.45,r);}
vec3 discSpread(vec3 p,vec3 n,vec3 v,float nv,float r){vec3 c=uDisc.xyz-p;float d2=max(dot(c,c),.04),i=inversesqrt(d2),nl=dot(n,c)*i;if(nl<=0.||c.y<=0.)return vec3(0.);float a=min(sqrt(r*r*r*r+.125*uDisc.w*uDisc.w/d2),1.);vec3 h=normalize(c*i+v);return uDiscTone*(3.14159*uDisc.w*uDisc.w*c.y*i/d2*nl*ggx(a,max(dot(n,h),0.))*seen(a,nl,nv)*dull(r));}
#else
#define dull(r) 0.
#define discSpread(p,n,v,nv,r) vec3(0.)
#define disc(p,r,al) vec3(0.)
#define discOn(p,n) vec3(0.)
#endif
`
/** How much of its mirrored surroundings the floor of the gong gives back, and the plate on its table: red, green, blue. */
const FLOOR_SHARE = '.70,.77,.99', PLATE_SHARE = '.56,.63,.80'
/** The table in the middle of the gong and the pillar it rides on, in metres above the gong's floor. How far the pillar reaches is told from outside (`uPost`): it ends at the floor of the Crown, where nothing stands over the plate but the sky. Only the gong has a mix of two panoramas that is told from outside (`uMix`). */
export const TABLE = { r: '4.38', top: '1.05', pillar: '1.5' }
export const LOOK = `
uniform samplerCube uCap;uniform vec3 uCapAt;uniform vec4 uHull[4];uniform vec4 uAxis;uniform vec3 uTurn;uniform mat4 uFrame;
#ifndef TWO
#define STEP1(l) (l)
#endif
#ifdef TWO
uniform samplerCube uCap2;uniform vec3 uCapAt2;uniform float uMix;uniform float uPost;
/* How many halvings of their full size the two panoramas of the gong still lack. The steps of a panorama are counted from its full size: counted from the size that is here, a small one was mirrored far more vaguely and in another colour. */
uniform vec2 uLods;
#define STEP1(l) max((l)-uLods.x,0.)
#define STEP2(l) max((l)-uLods.y,0.)
#ifdef THREE_
uniform samplerCube uCap3;uniform vec3 uCapAt3;
#endif
#endif
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
vec2 split(float r,float nv){vec4 c=r*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);float a=min(c.x*c.x,exp2(-9.28*nv))*c.x+c.y;return vec2(-1.04,1.04)*a+c.zw;}
#ifdef TWO
/* What stands in the middle of the gong is before the wall behind it: the table, and the pillar above the table. Without it the floor would mirror the lit wall through both. */
float core(vec3 p,vec3 r,float R,float low,float top){float a=dot(r.xz,r.xz),b=dot(p.xz,r.xz),c=dot(p.xz,p.xz)-R*R,d=b*b-a*c;if(c<.02||b>=0.||d<=0.||a<1e-6)return 1e4;float t=(-b-sqrt(d))/a,y=p.y+r.y*t;return y>low&&y<top?max(t,.05):1e4;}
#endif
#ifdef TWO
${RING_GLSL}
#endif
float way(vec3 p,vec3 r){
  float t=max(((r.y<0.?uAxis.z:uAxis.w)-p.y)/(abs(r.y)<1e-4?(r.y<0.?-1e-4:1e-4):r.y),.05);vec2 o=p.xz-uAxis.xy;float rr=dot(r.xz,r.xz),oo=dot(o,o),or=dot(o,r.xz);
  for(int i=0;i<4;i++){vec4 h=uHull[i];float R=h.x+h.z*(p.y-h.y),A=rr-h.z*h.z*r.y*r.y,B=or-h.z*R*r.y,C=oo-R*R,D=B*B-A*C,s=sqrt(max(D,0.));t=min(t,max(B<0.?(A>1e-4?(s-B)/A:1e4):(D>0.?-C/max(B+s,1e-4):1e4),.05));}
#ifdef TWO
  if(uMix>=0.)t=min(t,min(core(p,r,${TABLE.r},-.1,${TABLE.top}),core(p,r,${TABLE.pillar},${TABLE.top},uPost)));
  if(uDrum>0.)t=ringed(p,r,t);
#endif
  return t;
}
vec3 round_(vec3 p,vec3 r,vec3 at){vec2 a=normalize(p.xz-uTurn.xy),b=normalize(at.xz-uTurn.xy);float c=dot(a,b),s=a.x*b.y-a.y*b.x;return vec3(c*r.x-s*r.z,r.y,s*r.x+c*r.z);}
vec4 mirror(vec3 p,vec3 r,vec3 at,float t){if(uTurn.z>.5){vec3 x=vec3(uTurn.x,0.,uTurn.y);r=round_(p,r,at);p=round_(p,p-x,at)+x;}vec3 q=p+r*t-at;return vec4(q,t/max(length(q),.1));}
vec3 soft(vec3 p,vec3 n){if(uTurn.z>.5){vec3 x=vec3(uTurn.x,0.,uTurn.y);n=round_(p,n,uCapAt);p=round_(p,p-x,uCapAt)+x;}return n*4.+p-uCapAt;}
float grain(vec3 q){vec3 w=normalize(q),x=dFdx(w),y=dFdy(w);return max(dot(x,x),dot(y,y));}
#ifdef TWO
float second(vec3 p){if(uMix>=0.)return uMix;vec3 a=p-uCapAt,b=p-uCapAt2;float x=dot(a,a),y=dot(b,b);return smoothstep(.36,.64,x/(x+y));}
#ifdef THREE_
vec3 shares(vec3 p){vec3 a=p-uCapAt,b=p-uCapAt2,c=p-uCapAt3,d=vec3(dot(a,a),dot(b,b),dot(c,c))+1e-4,e=d.yzx,f=d.zxy,w=smoothstep(.36,.64,e/(d+e))*smoothstep(.36,.64,f/(d+f));return w/max(w.x+w.y+w.z,1e-4);}
#endif
#endif
${VAGUE_GLSL}
vec3 image(vec3 p,vec3 r,float al,out float wide){
#ifdef THREE_
  float t=way(p,r);vec4 q=mirror(p,r,uCapAt,t),k=mirror(p,r,uCapAt2,t),j=mirror(p,r,uCapAt3,t);vec3 w=shares(p),h=min(sqrt(al*al*min(vec3(q.w*q.w,k.w*k.w,j.w*j.w),2.)+vec3(grain(q.xyz),grain(k.xyz),grain(j.xyz))*.15),1.),l=7.*sqrt(vec3(vaguer(h.x,p,r,uCapAt,q.xyz),vaguer(h.y,p,r,uCapAt2,k.xyz),vaguer(h.z,p,r,uCapAt3,j.xyz))),c=vec3(0.);wide=dot(w,h);
  if(w.x>.004)c+=w.x*textureLod(uCap,q.xyz,l.x).rgb;if(w.y>.004)c+=w.y*textureLod(uCap2,k.xyz,l.y).rgb;if(w.z>.004)c+=w.z*textureLod(uCap3,j.xyz,l.z).rgb;return c;
#else
  float t=way(p,r);vec4 q=mirror(p,r,uCapAt,t);float g=grain(q.xyz)*.15;wide=min(sqrt(al*al*min(q.w*q.w,2.)+g),1.);vec3 c=textureLod(uCap,q.xyz,STEP1(7.*sqrt(vaguer(wide,p,r,uCapAt,q.xyz)))).rgb;
#ifdef TWO
  vec4 k=mirror(p,r,uCapAt2,t);float h=min(sqrt(al*al*min(k.w*k.w,2.)+grain(k.xyz)*.15),1.);c=mix(c,textureLod(uCap2,k.xyz,STEP2(7.*sqrt(vaguer(h,p,r,uCapAt2,k.xyz)))).rgb,second(p));
#endif
  return c;
#endif
}
${DISC}`

const ROOM_VS = `${HEAD}in vec3 position;in vec3 normal;in vec2 uv;in vec2 uv1;uniform mat4 modelMatrix;uniform mat4 viewMatrix;uniform mat4 projectionMatrix;uniform mat4 uFrame;out vec3 vP;out vec3 vN;out vec2 vUv;out vec2 vL;
#ifdef KEPT
invariant gl_Position;
#endif
#ifdef SHAKES
uniform float uTime;${TREMBLE}${MOMENT_DROPS}
#endif
#ifdef FOLK
in vec4 stand;in vec4 lit;uniform vec3 cameraPosition;uniform vec2 uFade;out vec3 vLit;out float vHere;
#endif
#ifdef WAVES
${WAVES_VS}
#endif
void main(){vec4 w=modelMatrix*vec4(position,1.);
#ifdef FOLK
float ts=sin(stand.w),tc=cos(stand.w);mat3 way=mat3(tc,0.,-ts,0.,1.,0.,ts,0.,tc);w.xyz=way*w.xyz*lit.w+stand.xyz;vLit=lit.rgb;vHere=smoothstep(uFade.x,uFade.y,distance(stand.xz,cameraPosition.xz));
#endif
vP=(uFrame*w).xyz;
#ifdef SHAKES
vec3 q=moment(tremble(vP,uTime),uHang);w.xyz+=transpose(mat3(uFrame))*(q-vP);vP=q;
#endif
vN=mat3(uFrame)*(mat3(modelMatrix)*normal);
#ifdef FOLK
vN=mat3(uFrame)*(way*(mat3(modelMatrix)*normal));
#endif
#ifdef WAVES
vec3 hung=vP;wave(vP,vN);w.xyz+=transpose(mat3(uFrame))*(vP-hung);
#endif
vUv=uv;vL=uv1;gl_Position=projectionMatrix*viewMatrix*w;}`
/** What stands under the great Bell mirrors its lamplit hollow and the lit post in it. The one panorama of the open air was taken outside, so both are found by their shapes. */
export const UNDER = `
const vec3 LIT_HOLLOW=vec3(1.10,.41,.095),LIT_POST=vec3(.60,.25,.065);
vec2 under(vec3 p,vec3 n,vec3 r,float s){
  float rp=length(p.xz),edge=81.-1.3*min(p.y,34.),w=2.+30.*s,inward=1.-smoothstep(-.17,-.03,dot(n.xz,p.xz)/max(rp,1.)),t=(14.5-p.y)/(abs(r.y)<1e-3?1e-3:r.y),wide=1.-smoothstep(58.-w,58.+w*.5,length(p.xz+r.xz*t)),a;
  if(p.y>14.5&&p.y<47.&&rp<edge+1.){a=r.y>0.?1.:1.-wide;a+=(1.-a)*smoothstep(-.3*s-.05,0.,r.y);a*=rp<=edge-5.?1.:inward;}
  else a=p.y<=14.5?wide*smoothstep(-.02,.04+s*.4,r.y)*(rp<=56.?1.:inward):0.;
  float A=max(dot(r.xz,r.xz),1e-4),b=dot(p.xz,r.xz),d=b*b/A-rp*rp+686.44,h=p.y+(-b-sqrt(max(d,0.)))/A*r.y;
  float c=b<0.&&rp>26.6?smoothstep(-40.-600.*s,40.+600.*s,d)*smoothstep(-6.-20.*s,4.*s+1e-3,h)*(1.-smoothstep(16.-3.*s,24.+20.*s,h)):0.;
  return vec2(a*(1.-c),c);
}`
/** A bell hangs under the lip of the great Bell: above it the lamplit hollow, behind it the lit core, round it sky and sea. Its own room was baked without them. */
/**
 * By night the drum of the great bell mirrors a dark sky and would be darker than by evening, though as much light falls on it. It gets back what the evening's horizon gave it: how much less the panorama of the night shines, measured in every direction (north apart, where the bell itself stands) and drawn as one soft glow round the horizon, strongest in the west. It is stronger than measured by three quarters, and toward the south by more, for the black skin of the lowest band gives back so little that only then the pictures are as bright as by evening. The sky, the chains and the works keep the night as it is.
 */
const DUSK = `vec3 dusk(vec3 p,vec3 d){float y=d.y-.09,r=length(p.xz);if(r<25.5||r>33.||p.y>47.||(r>26.6&&p.y<1.2))return vec3(0.);return vec3(1.2,.93,.85)*(uHours.x*exp(-y*y/.21)*(.19+.36*pow(max(-d.x,1e-4),1.42)+.12*max(d.x,0.)*max(d.x,0.)));}`
const OPEN_AIR = `
uniform vec3 uBell;
const vec3 HOLLOW=vec3(.90,.46,.17),CORE=vec3(1.0,.52,.21);
float hollow(vec3 p,vec3 r,float s){if(r.y<=0.)return 0.;float t=(16.5-p.y)/max(r.y,1e-3);return (1.-smoothstep(60.-30.*s,66.+30.*s,length(p.xz+r.xz*t)))*smoothstep(0.,.04+s*.5,r.y);}
float core(vec3 p,vec3 r,float s){float a=max(dot(r.xz,r.xz),1e-4),b=dot(p.xz,r.xz),d=(b*b/a-dot(p.xz,p.xz))+676.;return b<0.?smoothstep(-40.-600.*s,40.+600.*s,d):0.;}
vec3 around(vec3 p,vec3 n,vec3 sky){float back=.5-.5*dot(n.xz,normalize(p.xz)),up=.5+.5*n.y,a=up*(.3+.5*back),c=.35*back;return sky*max(1.-a-c,0.)+HOLLOW*a+CORE*c;}
// a groove begins to show once it covers four points of the screen: thinner, it broke up into dashes
vec2 girdles(float y){float w=fwidth(y),s=0.,shade=1.;const vec2 G[7]=vec2[7](vec2(2.50,.16),vec2(3.30,.07),vec2(3.62,.12),vec2(6.90,.07),vec2(7.25,.15),vec2(7.60,.07),vec2(12.4,.14));
  for(int i=0;i<7;i++){float k=(y-G[i].x)/G[i].y,on=clamp(.5*G[i].y/max(w,1e-4)-1.,0.,1.);if(abs(k)<1.)s+=on*k/sqrt(max(1.-k*k,.12));shade*=1.-on*.45*exp(-pow((abs(k)-1.12)*5.,2.));}return vec2(s,shade);}
`
/** A lit ball is brightest in its middle and grows darker and warmer to its edge: what each colour keeps there. Its mean over the disc stays what it was. */
export const EDGE = [0.55, 0.35, 0.2] as const
const ROUND = `mix(vec3(${EDGE.join()}),vec3(${EDGE.map((a) => +(a + 1.5 * (1 - a)).toFixed(4)).join()}),clamp(dot(N,v),0.,1.))`
/** How much of a point a cut-out skin covers. */
export const EDGE_OF = 'clamp((c.a-uCut.x)/max(fwidth(c.a),1e-3)+.5,0.,1.)'
/** The four lamps outside that light a place most, each from where it stands. They are written out one by one, for a list with a changing index is slow on small chips. The weakest runs out where the names change: its share is nothing, so it is only asked how strong it is. A lamp behind the surface gives light to nothing here, and no gleam is reckoned of it. */
const FOUR = `  {vec4 who=floor(texture(uBeam,(vP-uLow)*uPer)*255.+.5),far=vec4(0.);int many=textureSize(uBeamC,0).x;
${['x', 'y', 'z', 'w'].map((c) => `  vec3 to_${c}=vec3(0.,1.,0.),tone_${c}=vec3(0.);float big_${c}=1.;{int k=int(who.${c});if(k<many){vec4 a=texelFetch(uBeamC,ivec3(k,0,0),0);vec3 d=a.xyz-vP;float q=max(dot(d,d),.04);tone_${c}=texelFetch(uBeamC,ivec3(k,1,0),0).rgb/q;far.${c}=lum(tone_${c});to_${c}=normalize(d);big_${c}=1.+a.w*.25/q;}}`).join('\n')}
  float last=min(min(far.x,far.y),min(far.z,far.w)),Ed=0.,flat_=0.,r4=rough*rough*rough*rough;vec3 lit=vec3(0.);
${['x', 'y', 'z', 'w'].map((c) => `  if(far.${c}>last){float w=last/far.${c};vec3 D=to_${c},tone=tone_${c}*(1.-w*w);float Nl=max(dot(N,D),0.),nl=max(dot(n,D),0.),e=lum(tone);Ed+=e*Nl*.31831;flat_+=e*nl*.31831;lit+=tone*(Nl*.31831);if(nl>0.){vec3 H=normalize(D+v);float al=min(sqrt(r4+(big_${c}-1.)+.0004),1.);vec3 spot=tone*(nl*ggx(al,max(dot(n,H),0.))*seen(al,nl,nv));F+=spot;rim+=spot*pow(1.-clamp(dot(v,H),0.,1.),5.);}}`).join('\n')}`
export const ROOM_FS = `${HEAD}in vec3 vP;in vec3 vN;in vec2 vUv;in vec2 vL;out vec4 o;uniform vec3 cameraPosition;uniform sampler2D uLight;uniform sampler2D uPart;uniform sampler2D uColour;uniform sampler2D uNormal;uniform sampler2D uOrm;uniform vec2 uTile;uniform vec4 uFlat;uniform vec3 uTint;uniform vec3 uGlow;uniform vec2 uCut;uniform float uGleam;${GIVE}${LOOK}
#ifdef ROWS
${ROWS_ON}
#endif
#ifdef EVEN
uniform vec2 uEven;
#endif
#ifdef LIFTED
uniform float uLift;/* how many times its stored light a skin gets that lay too dark */
#endif
#if defined(BEAMS)||defined(FEW)
uniform sampler3D uBeam;uniform sampler3D uBeamC;uniform vec3 uLow;uniform vec3 uPer;
#ifdef CALM
uniform float uCalm;uniform float uWide;
#endif
#endif
#ifdef SHADED
uniform highp sampler2DArray uShade;uniform vec4 uShadeAt;uniform vec4 uShadeOf[2];
#endif
#ifdef PANES
uniform ivec2 uPanes;
${PANED}
#endif
#ifdef APART
uniform highp usampler3D uWho;uniform vec4 uApart;
#endif
#if defined(APART)||defined(PAIR)
uniform highp sampler2D uLamps;
float lampFall(float kind,float t,float b,float c){if(kind>.5){float f=clamp((t-c)/max(1e-4,b-c),0.,1.);return f*f*(3.-2.*f);}if(t<=0.)return 0.;return kind<-.5?t:t*max(0.,(b-sqrt(max(0.,1.-t*t))/t)*c);}
#endif
#ifdef MANY
uniform vec4 uFarAt[${MERGED}];uniform vec3 uFarTone[${MERGED}];
#endif
uniform sampler3D uNear;uniform vec3 uNearLow;uniform vec3 uNearPer;uniform vec3 uNearTone;
#if defined(BREATHES)||defined(MOLTEN)
uniform float uTime;
#endif
#ifdef BREATHES
${EMBERS}
#endif
#ifdef MOLTEN
uniform vec3 uLive;${MOLTEN}
#endif
#ifdef OUTER
${OPEN_AIR}
#endif
#ifdef FOLK
in vec3 vLit;in float vHere;
#endif
#if defined(FEW)||defined(OUTER)
${HAZE}${OVER}
#endif
#ifdef FEW
${UNDER}
${DUSK}
#endif
#ifdef POLISHED
${POLISH}
#endif
#ifdef GLINTS
${MOMENT_GOLD}
#endif
#ifdef WAVES
${WAVES_FS}
#endif
#ifdef THROWN
${THROWN}
#endif
#ifdef CHART
${HEAVENS}
#endif
void main(){
#ifdef FOLK
  if(vHere<=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))))discard;
#endif
  vec3 eye=(uFrame*vec4(cameraPosition,1.)).xyz,v=normalize(eye-vP),N=normalize(vN);vec2 t=vUv*uTile;
  if(!gl_FrontFacing)N=-N;
#ifdef COLOUR
  vec4 c=texture(uColour,t);
#ifdef CUT
  float edge=${EDGE_OF};
#ifndef KEPT
  if(edge<.02)discard;
#endif
#endif
  vec3 base=c.rgb;
#ifdef SHELL
  vec3 mean=textureLod(uColour,t,12.).rgb;base=mix(mean,texture(uColour,t*.0931+.37).rgb,.45)*mix(vec3(1.),c.rgb/max(mean,vec3(1e-3)),.22)*uTint;
#endif
#else
  vec4 c=vec4(1.);vec3 base=uTint;
#endif
#ifdef ORM
#ifdef RM
  vec3 orm=vec3(1.,texture(uOrm,t).rg);
#else
  vec3 orm=texture(uOrm,t).rgb;
#endif
#else
  vec3 orm=vec3(1.,uFlat.xy);
#endif
  vec3 n=N;
#ifdef NORMAL
  vec2 m=texture(uNormal,t).xy*2.-1.;float z=sqrt(max(1.-dot(m,m),.01));m*=uFlat.z;vec3 px=dFdx(vP),py=dFdy(vP);vec2 ux=dFdx(vUv),uy=dFdy(vUv);vec3 a=cross(py,N),b=cross(N,px),T=a*ux.x+b*uy.x,B=a*ux.y+b*uy.y;float k=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20));n=normalize(T*(k*m.x)+B*(k*m.y)+N*z);
#endif
#ifdef SHELL
  vec2 band=uBell.z<0.?vec2(0.,1.):girdles(vP.y);n=normalize(n+(vec3(0.,1.,0.)-N*N.y)*band.x);base*=band.y;
#endif
#ifdef SHELL
  orm.g=max(orm.g,uFlat.x);
#endif
#if defined(FEW)||defined(OUTER)
  float bare_=0.;if(uCloudy>0.){bare_=over(vP);float w_=uRain*bare_;if(w_>0.){float up_=smoothstep(.15,.85,N.y);base*=1.-.30*w_*(1.-orm.b)*(.4+.6*up_);orm.g=mix(orm.g,orm.g*.42+.03,w_*(.35+.65*up_));n=normalize(mix(n,N,.55*w_*up_));}}
#endif
#ifdef EVEN
  orm.g=uEven.x+(orm.g-uEven.x)*uEven.y;
#endif
#ifdef CHART
  vec3 shine_;heavens(vP,N,v,base,orm,n,
#ifdef COLOUR
  textureLod(uColour,t,12.).rgb
#else
  uTint
#endif
  ,shine_);
#endif
  float rough=clamp(orm.g,.04,1.),metal=orm.b,open=orm.r,nv=dot(n,v);if(nv<.03){n=normalize(n+v*(.03-nv));nv=.03;}
  vec3 r=reflect(-v,n);float low=dot(r,N);if(low<0.){r=normalize(r-N*(low*1.02));low=clamp(1.+low*2.,0.,1.);}else low=1.;
  vec2 lx=dFdx(vL),ly=dFdy(vL);vec3 E=texture(uLight,vL).rgb;if(texture(uPart,vL).r<.5){vec2 z=vec2(textureSize(uLight,0));lx*=z;ly*=z;E=textureLod(uLight,vL,max(1.,.5*log2(max(max(dot(lx,lx),dot(ly,ly)),1e-9)))).rgb;}
#if defined(CHART)
#if CHART==3
  E=mix(E,calmed(E,textureLod(uLight,vec2(.5),20.).rgb,vP),vP.x>.215*length(vP.xz)?1.:.6);
#elif CHART<3
  E=calmed(E,textureLod(uLight,vec2(.5),20.).rgb,vP);{float b_=smoothstep(.9,3.2,lum(E)/max(lum(textureLod(uLight,vec2(.5),20.).rgb),1e-3));base=mix(base,vec3(.21,.150,.125),b_*.30*step(base.r,base.b));}/* near a lamp the blue turns to straw */
#endif
#endif
#ifdef LIFTED
  E*=uLift;
#endif
  vec3 S7=textureLod(uCap,soft(vP,N),STEP1(7.)).rgb+discOn(vP,N);
#ifdef TWO
  if(uMix>0.)S7=mix(S7,textureLod(uCap2,N*4.+vP-uCapAt2,STEP2(7.)).rgb,uMix);
#endif
#ifdef FOLK
  E=vLit*clamp(S7/max(textureLod(uCap,soft(vP,vec3(0.,1.,0.)),STEP1(7.)).rgb,vec3(1e-4)),.3,2.5);
#endif
  float wide;vec3 L=image(vP,r,rough*rough,wide);float re=sqrt(max(wide,rough*rough));
#ifdef FEW
  vec3 back=vec3(0.);if(uHours.x>0.){back=dusk(vP,N);S7+=back;L+=dusk(vP,r);}
#endif
#ifdef OUTER
  float s_=re,a_=hollow(vP,r,s_),c_=core(vP,r,s_)*(1.-a_);L=L*(1.-a_-c_)+HOLLOW*a_+CORE*c_;E=around(vP,n,S7)*mix(1.,.4,max(uBell.z,0.)*(1.-smoothstep(-.3,.1,dot(N.xz,normalize(vP.xz-uBell.xy)))));
#ifdef SHELL
  band.y*=mix(.6,1.1,smoothstep(1.5,13.,vP.y));L=mix(L,E,smoothstep(.5,.72,uFlat.x));E*=band.y;L*=band.y;
#endif
#endif
  vec3 F=vec3(0.);vec3 straight=vec3(0.);float turned=1.;
#if defined(FEW)||defined(APART)
  vec3 rim=vec3(0.);
#endif
#ifdef PAIR
  vec3 pair=vec3(0.);
#endif
#ifdef BEAMS
  vec3 g=(vP-uLow)*uPer;vec4 beam=texture(uBeam,g);float s=length(beam.xyz);if(s>1e-4){vec3 D=beam.xyz/s,tone=texture(uBeamC,g).rgb;float Nl=max(dot(N,D),0.),nl=max(dot(n,D),0.),Ed=s*Nl*.31831;float shade=clamp(lum(E)/max(Ed,1e-4),0.,1.);vec3 lit=tone*(s*shade);straight=min(lit*(Nl*.31831),E);turned=nl/max(Nl,.15);vec3 H=normalize(D+v);float al=min(sqrt(rough*rough*rough*rough+.35*beam.w*(.1+.9*smoothstep(.2,.45,rough))+.0004),1.);
#ifndef APART
#ifdef CALM
  al=min(sqrt(al*al+uWide*smoothstep(.3,.6,beam.w)),1.);
#endif
  F=lit*(nl*ggx(al,max(dot(n,H),0.))*seen(al,nl,nv));
#ifdef PAIR
  float mine=step(81.,dot(vP.xz,vP.xz))*smoothstep(.5,.8,abs(N.z));if(mine>0.){int side=(vP.z>0.?0:8)+(N.z>0.?4:0)+(vP.x>0.?2:0);vec3 rest=beam.xyz;float all=s/max(1.-beam.w,.02),told=0.,r4=rough*rough*rough*rough+.0004;
  for(int i=0;i<2;i++){vec4 A=texelFetch(uLamps,ivec2(side+i,0),0),B=texelFetch(uLamps,ivec2(side+i,1),0),C=texelFetch(uLamps,ivec2(side+i,2),0),S=texelFetch(uLamps,ivec2(side+i,3),0);vec3 D1=A.xyz-vP;float q=max(dot(D1,D1),.04);D1/=sqrt(q);vec3 hue=C.rgb*(mine*lampFall(A.w,-dot(D1,B.xyz),B.w,C.w)/q);float e=lum(hue),Nl1=dot(N,D1);if(e<=0.)continue;rest-=D1*e;all-=e;told+=e*max(Nl1,0.);float n1=max(dot(n,D1),0.)*smoothstep(0.,.12,Nl1),a1=min(sqrt(r4+max(.0025,max(length(S.xyz),S.w)*S.w)/q),1.);vec3 H1=normalize(D1+v);pair+=hue*(n1*ggx(a1,max(dot(n,H1),0.))*seen(a1,max(n1,1e-3),nv));}
  shade=clamp(lum(E)/max((told+max(dot(N,rest),0.))*.31831,1e-4),0.,1.);pair*=shade;float s3=min(length(rest),max(all,0.));F=vec3(0.);if(s3>1e-4){D=normalize(rest);nl=max(dot(n,D),0.);al=min(sqrt(r4+.35*clamp(1.-s3/all,0.,1.)*(.1+.9*smoothstep(.2,.45,rough))),1.);F=tone*(s3*shade*nl*ggx(al,max(dot(n,normalize(D+v)),0.))*seen(al,nl,nv));}}
#endif
  }
#ifdef CALM
  F*=mix(1.,smoothstep(.2,.3,rough),uCalm);
#endif
#ifdef PAIR
  F+=pair;
#endif
#else
  float all=s/max(1.-beam.w,.02),whole=all,told=0.,r4=rough*rough*rough*rough+.0004;vec3 rest=beam.xyz;
#ifdef SHADED
  vec2 at9=(vL-uShadeAt.xy)*uShadeAt.zw;vec4 arrives=texture(uShade,vec3(at9,0.)),later=texture(uShade,vec3(at9,1.));vec3 F9=vec3(0.),rim9=vec3(0.);float known=0.;
#endif
  if(uApart.x>.5){vec3 cell=clamp(g,0.,.99999)*vec3(textureSize(uWho,0)/ivec3(${TEXELS},1,1));ivec3 own3=ivec3(cell)*ivec3(${TEXELS},1,1);uvec4 w0=texelFetch(uWho,own3,0),w1=texelFetch(uWho,own3+ivec3(1,0,0),0),b0=texelFetch(uWho,own3+ivec3(2,0,0),0),b1=texelFetch(uWho,own3+ivec3(3,0,0),0);float fine=1.-smoothstep(.45,.6,rough);cell=fract(cell);cell*=cell*(3.-2.*cell);int names=int(uApart.x+.5);
  for(int i=0;i<24;i++){if(i>=names&&fine<=0.)break;uint name=((i<12?w0:w1)[(i/3)&3]>>uint(10*(i%3)))&1023u,by=((i<16?b0:b1)[(i>>2)&3]>>uint(8*(i&3)))&255u;if(name==1023u)break;if(by==0u)continue;int k=int(name);vec4 A=texelFetch(uLamps,ivec2(k,0),0),B=texelFetch(uLamps,ivec2(k,1),0),C=texelFetch(uLamps,ivec2(k,2),0),S=texelFetch(uLamps,ivec2(k,3),0);
#ifdef SHADED
    vec4 own9=vec4(equal(uShadeOf[0],vec4(k))),far9=vec4(equal(uShadeOf[1],vec4(k)));float mine=dot(own9+far9,vec4(1.)),come=dot(own9,arrives)+dot(far9,later);
#endif
    vec3 d=A.xyz-vP;float dd=dot(d,d),far=dd+dot(S.xyz,S.xyz)+.04;far=lum(C.rgb)*lampFall(A.w,-dot(d,B.xyz)/sqrt(far),B.w,C.w)/far;float w=smoothstep(.03,.08,far/max(max(whole,far),1e-6));if(i>=names||w<1.){float a0=min(r4+(dot(S.xyz,S.xyz)+S.w*S.w)/max(dd,.04),1.),h0=dot(n,normalize(d/sqrt(max(dd,1e-6))+v)),k0=a0/(h0*h0*(a0-1.)+1.);k0=fine*smoothstep(.003,.012,k0*k0);w=max(i<names?w:w*fine,k0);}if(w<.01)continue;
    if(by<255u){vec4 at4=mix(vec4(by&1u,(by>>1u)&1u,(by>>2u)&1u,(by>>3u)&1u),vec4((by>>4u)&1u,(by>>5u)&1u,(by>>6u)&1u,(by>>7u)&1u),cell.z);vec2 at2=mix(at4.xy,at4.zw,cell.y);w*=mix(at2.x,at2.y,cell.x);if(w<.01)continue;}
    float half_=length(S.xyz);if(half_>0.){w*=smoothstep(1.,3.,sqrt(dd)/half_);if(w<.01)continue;}ivec2 of=ivec2(1);vec3 over=vec3(0.);if(half_>0.){of=ivec2(clamp(ceil(2.*vec2(half_,S.w)/(.3*sqrt(max(dd,.25)))),vec2(1.),uApart.yz));over=cross(B.xyz,S.xyz/half_)*S.w;}float many=float(of.x*of.y),own=max(.0025,(half_>0.?half_:S.w)*S.w/many);
    for(int y=0;y<of.y;y++)for(int x=0;x<of.x;x++){vec3 D1=d+S.xyz*((float(x)+.5)/float(of.x)*2.-1.)+over*((float(y)+.5)/float(of.y)*2.-1.);float q=max(dot(D1,D1),.04);D1/=sqrt(q);float f=lampFall(A.w,-dot(D1,B.xyz),B.w,C.w);if(f<=0.)continue;vec3 hue=C.rgb*(f*w/(q*many));float e=lum(hue);rest-=D1*e;all-=e;
#ifdef SHADED
      if(mine>.5)known+=come*e*max(dot(N,D1),0.);else
#endif
      told+=e*max(dot(N,D1),0.);
      float n1=max(dot(n,D1),0.)*smoothstep(0.,.12,dot(N,D1));if(n1<=0.)continue;
#ifdef PANES
      if(k>=uPanes.x&&k<=uPanes.y)continue;
#endif
      float a1=min(sqrt(r4+own/q),1.);vec3 H1=normalize(D1+v),spot=hue*(n1*ggx(a1,max(dot(n,H1),0.))*seen(a1,max(n1,1e-3),nv));
#ifdef SHADED
      if(mine>.5){F9+=spot*come;rim9+=spot*(come*pow(1.-clamp(dot(v,H1),0.,1.),5.));continue;}
#endif
      F+=spot;rim+=spot*pow(1.-clamp(dot(v,H1),0.,1.),5.);}}}
  float s3=min(length(rest),max(all,0.));if(uApart.x>.5){
#ifdef SHADED
  shade=clamp((lum(E)-known*.31831)/max((told+max(dot(N,rest),0.))*.31831,1e-4),0.,1.);F=F*shade+F9;rim=rim*shade+rim9;
#else
  if(uApart.w>0.)shade=clamp(lum(E)/max((told+max(dot(N,rest),0.))*.31831,1e-4),0.,1.);F*=shade;rim*=shade;
#endif
  }
#ifndef NAMED
  if(s3>1e-4){D=normalize(rest);nl=max(dot(n,D),0.);al=min(sqrt(rough*rough*rough*rough+.35*clamp(1.-s3/all,0.,1.)+.0004),1.);vec3 H1=normalize(D+v),spot=tone*(s3*shade*nl*ggx(al,max(dot(n,H1),0.))*seen(al,nl,nv));F+=spot;if(uApart.x>.5)rim+=spot*pow(1.-clamp(dot(v,H1),0.,1.),5.);}
#endif
  }
#endif
#endif
#ifdef MANY
  {float Ed=0.,flat_=0.;vec3 lit=vec3(0.);
  for(int i=0;i<${MERGED};i++){vec3 to=uFarAt[i].xyz-vP;float q=max(dot(to,to),1.);vec3 D=to/sqrt(q),tone=uFarTone[i]/q,H=normalize(D+v);float Nl=max(dot(N,D),0.),nl=max(dot(n,D),0.),al=min(sqrt(rough*rough*rough*rough+.25*uFarAt[i].w/q+.0004),1.);Ed+=lum(tone)*Nl*.31831;flat_+=lum(tone)*nl*.31831;lit+=tone*(Nl*.31831);vec3 spot=tone*(nl*ggx(al,max(dot(n,H),0.))*seen(al,nl,nv));F+=spot;rim+=spot*pow(1.-clamp(dot(v,H),0.,1.),5.);}
  if(Ed>1e-5){float shade=clamp(lum(E)/Ed,0.,1.);straight=min(lit*shade,E);turned=min(flat_/Ed,6.);F*=shade;rim*=shade;}}
#elif defined(FEW)
${FOUR}
  if(Ed>1e-5){float shade=clamp(lum(E)/Ed,0.,1.);straight=min(lit*shade,E);turned=min(flat_/Ed,6.);F*=shade;rim*=shade;}else{F=vec3(0.);rim=F;}}
#endif
#ifdef MIRRORED
  {float seen_=1.-step(.5,uBelowAt.z);F*=seen_;
#if defined(FEW)||defined(APART)
  rim*=seen_;
#endif
  }
#endif
#ifdef SOFT
  F=vec3(0.);straight=vec3(0.);turned=1.;
#if defined(FEW)||defined(APART)
  rim=vec3(0.);
#endif
#endif
#ifdef POST
  float post=(1.-smoothstep(${POSTS.wide},${POSTS.wide}+.04,length(vec2(abs(vP.x)-${POSTS.x},vP.z-${POSTS.z}))))*step(${POSTS.above},vP.y);F*=mix(1.,${POSTS.lamps},post);
#else
  const float post=0.;
#endif
  F*=uGleam;
#if defined(FEW)||defined(APART)
  rim*=uGleam;
#endif
#ifndef NAMED
  vec3 h=(vP-uNearLow)*uNearPer;vec4 fire=texture(uNear,h);vec3 in_=step(vec3(0.),h)*step(h,vec3(1.));float s2=length(fire.xyz)*in_.x*in_.y*in_.z;if(s2>1e-3&&rough>.07){vec3 D=normalize(fire.xyz);float Nl=max(dot(N,D),0.),nl=max(dot(n,D),0.),Ed=s2*max(Nl,.05)*.31831*lum(uNearTone),k=clamp((lum(E-straight)-.7*lum(S7))/max(Ed,1e-4),0.,mix(3.,${POSTS.flame},post));vec3 H=normalize(D+v);float al=min(sqrt(rough*rough*rough*rough+.3*fire.w+.0025),1.);F+=uNearTone*(s2*k*smoothstep(.07,.2,rough)*nl*ggx(al,max(dot(n,H),0.))*seen(al,nl,nv));}
#endif
#ifdef OUTER
  L*=low;S7=E;
#else
  F+=discSpread(vP,n,v,nv,rough)*clamp(lum(E)/max(lum(discOn(vP,N)),1e-4),0.,1.);
  float here=lum(E-straight)/max(lum(S7),1e-4),rub=smoothstep(.10,.62,rough);
#ifdef FEW
  here=max(here,min(lum(E)/max(lum(S7),1e-4),1.));
#endif
#ifdef TWO
  /* The lit strips behind the lattices of the shaft are seen from the middle of the panorama, but hardly from the floor below them. The baked light of the floor knows how much of them comes down to it. */
  if(uMix>=0.)L*=mix(1.,clamp(here,.2,1.),smoothstep(.9,.98,N.y)*(1.-rub));
#endif
#ifdef SOFT
  L*=mix(1.,here<1.?max(here,0.):1.+${SLOWS}*log(1.+(here-1.)/${SLOWS}),rub);
#else
  L*=mix(1.,clamp(here,0.,mix(3.,${POSTS.mirrors},post)),rub);
#endif
  L+=disc(vP,r,rough*rough)*(1.-dull(rough))*(N.y>.98&&vP.y<.03?0.:1.);L*=mix(1.,open,.35+.65*rub)*low;
#ifdef FEW
  vec2 lamp=under(vP,N,r,re);L=L*(1.-lamp.x-lamp.y)+LIT_HOLLOW*lamp.x+LIT_POST*lamp.y;
#endif
#endif
#ifdef POLISHED
  L=polished(L,re,nv,N,vP,eye);
#endif
#if defined(TWO)&&!defined(OUTER)
  /* A plain share, measured: with the whole panorama the floor and the plate are paler and yellower than in the traced pictures of the gong. */
  if(uMix>=0.)L*=mix(vec3(1.),vP.y>${TABLE.top}-.05?vec3(${PLATE_SHARE}):vec3(${FLOOR_SHARE}),smoothstep(.9,.98,N.y)*(1.-rub));
#endif
  vec2 ab=split(re,nv);float ess=ab.x+ab.y;vec3 more=1.+base*(1./max(ess,.2)-1.),o3=((base*ab.x+ab.y)*L+base*F)*more*metal;
#if defined(FEW)||defined(APART)
  o3+=(1.-base)*rim*more*metal;
#endif
  if(metal<.985){float f=uFlat.w*ab.x+ab.y;vec3 bent=(textureLod(uCap,soft(vP,n),STEP1(7.)).rgb+discOn(vP,n))/max(S7,vec3(1e-4));
#ifdef FEW
  if(uHours.x>0.)bent=(textureLod(uCap,soft(vP,n),STEP1(7.)).rgb+discOn(vP,n)+back)/max(S7,vec3(1e-4));
#endif
#ifdef OUTER
  bent=vec3(1.);
#endif
  o3+=(1.-metal)*(base*((E-straight)*clamp(bent,.25,2.5)+straight*min(turned,3.))*open*(1.-f)+f*L+uFlat.w*F);
#ifdef APART
  o3+=(1.-metal)*(1.-uFlat.w)*rim;
#endif
#ifdef PANES
  o3+=(1.-metal)*uGleam*paned(vP,n,v,nv,rough,uFlat.w);
#endif
  }
#if defined(ROWS)&&!defined(OUTER)
  o3+=base*rowsOn(vP,N,n)*(open*mix(1.,.45+.55*rub,metal)*(1.+.8*smoothstep(.2,.8,-N.y)));o3*=1.-rowsSoot;
#ifndef POLISHED
  if(N.y>.98)o3+=(base*ab.x+ab.y)*rowsMirror(vP,r)*2.;
#endif
#endif
#if defined(FEW)||defined(OUTER)
  if(uStorm.z>0.)o3+=vec3(.60,.72,.96)*uStorm.z*bare_*(base*open*(.10+.42*max(dot(n,uBolt.xyz),0.)));
#endif
  if(uTorch.w>0.){vec3 to=(uFrame*vec4(uTorch.xyz,1.)).xyz-vP;float q=dot(to,to);vec3 D=to/sqrt(q),H=normalize(D+v),lamp=vec3(1.,.80,.56)*(uTorch.w/(1.+q)*max(dot(n,D),0.)*smoothstep(0.,.08,dot(N,D)));float al=clamp(rough*rough,.03,1.);
    o3+=lamp*((1.-metal)*base+mix(vec3(uFlat.w),base,metal)*ggx(al,max(dot(n,H),0.))*seen(al,max(dot(n,D),1e-3),nv));}
  vec3 own=uGlow*(uCut.y>.5?max(1.016-c.a*1.032,0.):1.);
#ifdef BALL
  own*=${ROUND};
#endif
#ifdef BREATHES
  own*=breathe(vP,uTime);
#endif
#ifdef MOLTEN
  if(uMolten>0.)own=runs(vP,own);else o3+=molten(vP,n,v,base,rough,metal)*(.35+.65*open);
#endif
  o3+=own;
#ifdef THROWN
  o3+=throwOn(uMany>0?1.6:1.,vP,N,n,v,base,metal,rough);
#ifdef INHEAT
  o3=inHeat(o3,vP,v,n,base);
#endif
#ifdef LEAF
  o3+=leafRim(v,n);
#endif
#endif
#ifdef CHART
  o3+=shine_;
#endif
#ifdef GLINTS
  if(uMoment.x>=0.)o3=o3*(1.+uMoment.w)+base*glint(vP.y,1.);
#endif
#ifdef WAVES
  o3=answered(o3,base);
#endif
#if defined(FEW)||defined(OUTER)
  o3=hazed(o3,vP,eye);
#endif
  o=give(o3);
#ifdef CUT
  o.a=edge;
#endif
}`

const ADD_FS = `${HEAD}in vec2 vUv;out vec4 o;uniform sampler2D uColour;uniform vec2 uTile;uniform vec3 uGlow;${GIVE}${ONLY}
void main(){o=only(give(uGlow*max(1.016-texture(uColour,vUv*uTile).a*1.032,0.)));}`

const WORK_VS = `${HEAD}in vec3 position;in vec3 normal;in vec2 uv;in vec4 color;uniform mat4 modelMatrix;uniform mat4 viewMatrix;uniform mat4 projectionMatrix;out vec3 vW;out vec3 vN;out vec2 vUv;out vec4 vC;
void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=mat3(modelMatrix)*normal;vUv=uv;vC=color;gl_Position=projectionMatrix*viewMatrix*w;}`
export const WORK_FS = `${HEAD}in vec3 vW;in vec3 vN;in vec2 vUv;in vec4 vC;out vec4 o;uniform vec3 cameraPosition;uniform sampler2D uMap;uniform sampler2D uNrm;uniform sampler2D uMR;uniform vec4 uHas;uniform vec3 uDye;uniform vec2 uGrain;uniform vec4 uShine;uniform float uDull;uniform vec3 uKeyDir;uniform vec3 uRimDir;uniform vec3 uKey;uniform vec3 uRim;uniform vec4 uKeyAt;uniform vec4 uRimAt;uniform vec2 uSpan;uniform float uLampOn;uniform vec3 uLampP;uniform float uLampWarm;${GIVE}${LOOK}
#ifdef THROWN
${THROWN}
#endif
vec3 lit(vec3 c,vec3 l,vec3 v,vec3 n,float nv,vec3 base,vec3 f0,float f9,float metal,float a,vec3 more){float nl=dot(n,l);if(nl<=0.)return vec3(0.);vec3 h=normalize(l+v);float nh=max(dot(n,h),0.),vh=max(dot(v,h),0.);vec3 f=f0+(f9-f0)*pow(1.-vh,5.);return c*nl*((1.-metal)*base*(1.-f)*uDull+f*more*ggx(a,nh)*seen(a,nl,nv));}
void main(){
  vec3 v=normalize(cameraPosition-vW),N=normalize(vN);if(!gl_FrontFacing)N=-N;vec4 b=uHas.x>.5?texture(uMap,vUv):vec4(1.);vec3 m=uHas.z>.5?texture(uMR,vUv).rgb:vec3(1.),n=N;m.gb*=uGrain;
  vec3 t=texture(uNrm,vUv).xyz*2.-1.;t.y*=uHas.w;vec3 px=dFdx(vW),py=dFdy(vW);vec2 ux=dFdx(vUv),uy=dFdy(vUv);vec3 A=cross(py,N),C=cross(N,px),T=A*ux.x+C*uy.x,B=A*ux.y+C*uy.y;float k=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20));if(uHas.y>.5)n=normalize(T*k*t.x+B*k*t.y+N*t.z);
  vec3 base=b.rgb*b.rgb*(b.rgb*.305306+.682171)+b.rgb*.012523;base*=uDye;float rough=clamp(m.g,.08,1.),metal=m.b,open=m.r*vC.r,nv=dot(n,v);if(nv<.03){n=normalize(n+v*(.03-nv));nv=.03;}
  vec3 r=reflect(-v,n);float low=smoothstep(-.3,.05,dot(r,N));vec3 p=(uFrame*vec4(vW,1.)).xyz;float wide;vec3 R=mat3(uFrame)*r,M=mat3(uFrame)*n,L=image(p,R,rough*rough,wide)+disc(p,R,rough*rough)*(1.-dull(rough)),amb=textureLod(uCap,soft(p,M),7.).rgb+discOn(p,M);float a=max(wide,rough*rough),re=sqrt(a);
  vec2 ab=split(re,nv);float ess=ab.x+ab.y;vec3 f0=mix(uShine.rgb,base,metal),more=1.+f0*(1./max(ess,.2)-1.);float so=clamp(pow(nv+open,exp2(-16.*rough-1.))-1.+open,0.,1.)*low;
  float f9=1.-(1.-uShine.w)*(1.-metal);vec3 c=(f0*ab.x+f9*ab.y)*more*mix(base*amb*(.35+.65*open),L,so)+(1.-metal)*base*amb*open;
  float up=clamp((vW.y-uSpan.x)*uSpan.y,-1.,1.);float far=abs(up)*2.;vec4 at=up<0.?vec4(uKeyAt.yx,uRimAt.yx):vec4(uKeyAt.zw,uRimAt.zw);vec2 gets=far<1.?mix(vec2(1),at.xz,far):mix(at.xz,at.yw,far-1.);
  c+=lit(uKey*gets.x*(uDull<1.?vC.r:vC.g),uKeyDir,v,n,nv,base,f0,f9,metal,a,more)+lit(uRim*gets.y*(uDull<1.?vC.r:vC.b),uRimDir,v,n,nv,base,f0,f9,metal,a,more);
  c+=discSpread(p,M,mat3(uFrame)*v,nv,rough)*f0*more*so;
  if(uLampOn>0.){vec3 l=uLampP-vW;float d2=dot(l,l);c+=lit(vec3(1.,.82,.6)*uLampOn*(1.-uLampWarm*vec3(0.,.17,.40))/(1.+d2),l/sqrt(d2),v,n,nv,base,f0,f9,metal,a,more);}
  if(uTorch.w>0.){vec3 l=uTorch.xyz-vW;float d2=dot(l,l);c+=lit(vec3(1.,.80,.56)*uTorch.w/(1.+d2),l/sqrt(d2),v,n,nv,base,f0,f9,metal,a,more);}
#ifdef THROWN
#ifdef HEARTH
  c*=mix(1.,2.8,smoothstep(8.5,13.5,distance(p.xz,vec2(11.25,-27.16))));/* the lamps of the works far from the door */
#endif
  c+=throwOn(uMany>0?7.:1.,p,mat3(uFrame)*N,M,mat3(uFrame)*v,base,metal,rough);
#endif
  o=give(c);
}`

/** Thin glass: what it mirrors is laid over the picture so that the order of the panes does not matter. It casts no shadow and writes no depth. A case that is looked into gives up its panes. */
const GLASS_VS = `${HEAD}in vec3 position;in vec3 normal;in float no;uniform mat4 modelMatrix;uniform mat4 viewMatrix;uniform mat4 projectionMatrix;uniform mat4 uFrame;uniform vec2 uOpen;out vec3 vP;out vec3 vN;out float vK;
void main(){vec4 w=modelMatrix*vec4(position,1.);vP=(uFrame*w).xyz;vN=mat3(uFrame)*(mat3(modelMatrix)*normal);vK=1.-uOpen.y*step(abs(no-uOpen.x),.5);gl_Position=projectionMatrix*viewMatrix*w;}`
const GLASS_FS = `${HEAD}in vec3 vP;in vec3 vN;in float vK;out vec4 o;uniform vec3 cameraPosition;${GIVE}${LOOK}
void main(){vec3 v=normalize((uFrame*vec4(cameraPosition,1.)).xyz-vP),n=normalize(vN);if(dot(n,v)<0.)n=-n;float nv=clamp(dot(n,v),.03,1.),f=.04+.96*pow(1.-nv,5.);f=2.*f/(1.+f);float wide;vec3 R=reflect(-v,n),L=image(vP,R,.0144,wide)+disc(vP,R,.0144);o=give(L*f*vK);}`
export const glassMaterial = (u: Uniforms, light: Lighting, open: THREE.Vector2) => raw(GLASS_VS, GLASS_FS, { ...u, ...light, uOpen: { value: open } }, { defines: { ...(light.uCap2 && { TWO: '' }), ...(light.uCap3 && { THREE_: '' }), ...(light.uDisc && { DISC: '' }) }, side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 4, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor })

export interface Lighting extends Uniforms { uCap: THREE.IUniform; uCapAt: THREE.IUniform; uHull: THREE.IUniform; uAxis: THREE.IUniform; uTurn: THREE.IUniform; uFrame: THREE.IUniform }
/** Whether the green of a relief picture counts along the picture's second coordinate, which runs down the picture. The shader reads it so; our own files are written so and marked `down`. Only a file marked `up` is turned. */
export const alongV = (mark: unknown) => mark !== 'up'
/** `up`: the relief picture is read as `alongV` says. */
export interface Skin { map: THREE.Texture | null; nrm: THREE.Texture | null; mr: THREE.Texture | null; up: boolean; shine?: THREE.Vector4; own?: Own; gleam?: Gleam | null }
/** What a file says in numbers: they multiply its pictures, and stand alone where it has none. */
export interface Own { dye: THREE.Vector3; grain: THREE.Vector2 }
export const ownOf = (m: THREE.MeshStandardMaterial, told?: readonly [rough: number, metal: number]): Own => ({ dye: new THREE.Vector3(m.color.r, m.color.g, m.color.b), grain: new THREE.Vector2(...(told ?? ([m.roughness, m.metalness] as const))) })
const UNTOLD = 0.3185
const PLAIN_SHINE = new THREE.Vector4(0.04, 0.04, 0.04, 1)
export const shineOf = (m: THREE.Material): THREE.Vector4 => { const { specularIntensity: k, specularColor: c } = m as THREE.MeshPhysicalMaterial; return k === undefined || !c ? PLAIN_SHINE : new THREE.Vector4(Math.min(1, 0.04 * c.r) * k, Math.min(1, 0.04 * c.g) * k, Math.min(1, 0.04 * c.b) * k, k) }
const workText = (s: Skin, finish: THREE.Vector4 | null) => { const fs = s.gleam ? gleaming(WORK_FS) : WORK_FS; return finish ? finished(fs) : fs }
/** Works whose metal is drawn from its outer side only: the inner foot of this monstrance, seen from behind, would show through the gilt. Its glass has two sides. */
export const OUTER_SIDE: ReadonlySet<string> = new Set(['68c6c5b6'])
export const workMaterial = (u: Uniforms, s: Skin, finish: THREE.Vector4 | null = null, outside = false) => raw(WORK_VS, workText(s, finish), { uDull: { value: 1 }, uKeyAt: { value: new THREE.Vector4(1, 1, 1, 1) }, uRimAt: { value: new THREE.Vector4(1, 1, 1, 1) }, uSpan: { value: new THREE.Vector2() }, ...u, ...(finish && { uFinish: { value: finish } }), uMap: { value: s.map }, uNrm: { value: s.nrm }, uMR: { value: s.mr }, uHas: { value: new THREE.Vector4(s.map ? 1 : 0, s.nrm ? 1 : 0, s.mr ? 1 : 0, s.up ? 1 : -1) }, uDye: { value: s.own?.dye ?? new THREE.Vector3().setScalar(s.map ? 1 : UNTOLD) }, uGrain: { value: s.own?.grain ?? new THREE.Vector2(s.mr ? 1 : 0.5, 1) }, uShine: { value: s.shine ?? PLAIN_SHINE }, ...(s.gleam && gleamUniforms(s.gleam)) }, { defines: { ...(u.uDisc && { DISC: '' }), ...(s.gleam && gleamDefines(s.gleam)) }, side: outside ? THREE.FrontSide : THREE.DoubleSide })

/** Many small things in one drawing, as they lie on the table of the bazaar: lit as a work is, but colour, roughness, metal and which of the relief pictures of `nrm` it bears are told at every point. `color`: the root of the colour and how open the point lies; `make`: roughness, metal, picture, depth of the relief. */
const swapped = (s: string, l: readonly [string, string][]) => l.reduce((t, [a, b]) => { if (!t.includes(a)) throw new Error(`the text of the works has no "${a}"`); return t.replaceAll(a, b) }, s)
const TABLE_VS = swapped(WORK_VS, [['in vec4 color;', 'in vec4 color;in vec4 make;out vec3 vTone;out vec4 vMake;'], ['vC=color;', 'vC=color.aaaa;vTone=color.rgb*color.rgb;vMake=vec4(make.xy,floor(make.z*255.+.5),make.w);']])
export const TABLE_FS = swapped(WORK_FS, [['uniform vec3 uDye;uniform vec2 uGrain;', 'in vec3 vTone;in vec4 vMake;'], ['base*=uDye;', 'base*=vTone;'], ['m.gb*=uGrain;', 'm.gb*=vMake.xy;'], ['uniform sampler2D uNrm;', 'uniform mediump sampler2DArray uNrm;'], ['vec3 t=texture(uNrm,vUv).xyz*2.-1.;', 'vec3 t=texture(uNrm,vec3(vUv,floor(vMake.z+.5)),vMake.z>3.5?.7:-.5).xyz*2.-1.;t.xy*=vMake.w*(vMake.z<.5?1.9:vMake.z>1.5&&vMake.z<2.5?1.4:1.);'],
  // over the table hangs the striped canopy, lit from below by its lantern, and under the wares lies the cloth, dark close to them and ending at the edge of the board: neither is in the picture of the open air that they mirror
  ['float a=max(wide,rough*rough),re=sqrt(a);', 'float a=max(wide,rough*rough),re=sqrt(a);float down=max(-r.y,.05),far0=(vW.y-16.4435)/down,band=sin((vW.z+r.z*(18.6-vW.y)/max(r.y,.2))*7.);vec3 toL=normalize(uLampP-vW),canopy=vec3(.15,.112,.08)*(1.+.35*band*(1.-smoothstep(.15,.6,re)))+vec3(.34,.23,.13)*pow(max(dot(r,toL),0.),14.),under=vec3(.2,.152,.106)*mix(.45,1.,smoothstep(0.,.2,far0))*mix(1.,.4,smoothstep(-62.72,-62.6,vW.x+r.x*far0));L=mix(mix(L,canopy,.9*smoothstep(.16,.5,r.y)),under,.92*smoothstep(-.02,.2+.4*re,-r.y))+vec3(.2,.13,.07)*pow(max(dot(r,uKeyDir),0.),10.);amb*=mix(1.,.7,smoothstep(-.2,.8,n.y));'],
  // the lantern under the canopy, in its own colour
  ['vec3(1.,.82,.6)*uLampOn', 'vec3(1.,.66,.4)*uLampOn'], ['l/sqrt(d2),v,n,nv,base,f0,f9,metal,a,more);}', 'l/sqrt(d2),v,n,nv,base,f0,f9,metal,a,more)*vC.r;}'],
  // what the wares take from the light on the cloth: uMap is that picture, and uLies says where it lies. A sheet of its own would come through the floor of a plate, which is a hair higher
  ['o=give(c);', 'if(vMake.z>3.5&&N.y>.7){vec2 q=(uLies.xy-vW.zx)*uLies.zw;if(q.y>0.&&q.y<1.)c*=1.-texture(uMap,q).r;}o=give(c);'], ['uniform vec4 uHas;', 'uniform vec4 uHas;uniform vec4 uLies;']])
export const tableMaterial = (u: Uniforms, nrm: THREE.DataArrayTexture, shade: THREE.Texture, lies: THREE.Vector4) => raw(TABLE_VS, TABLE_FS, { uKeyAt: { value: new THREE.Vector4(1, 1, 1, 1) }, uRimAt: { value: new THREE.Vector4(1, 1, 1, 1) }, uSpan: { value: new THREE.Vector2() }, ...u, uMap: { value: shade }, uLies: { value: lies }, uNrm: { value: nrm }, uMR: { value: null }, uHas: { value: new THREE.Vector4(0, 1, 0, 1) }, uShine: { value: PLAIN_SHINE } }, { defines: { ...(u.uDisc && { DISC: '' }) }, side: THREE.DoubleSide })

/** The glass of a work, such as that of a watch: known by the word on its material, for its mesh has the name of the whole work. Seen through, with the room mirrored in it. */
export const isGlass = (m: { name: string; transparent: boolean }) => m.name === 'glass' && m.transparent
/** Clear glass has no picture and no colour of its own. */
export const isClear = (m: { map: THREE.Texture | null; color: THREE.Color }) => !m.map && Math.min(m.color.r, m.color.g, m.color.b) > 0.98
/** Coloured glass: as much of its own colour, picture and relief as it is opaque, lit as the work is; the rest is seen through, and the room is mirrored over both. Where its file calls it metal, the colour goes into the mirror. */
const TINT_FS = `${HEAD}in vec3 vW;in vec3 vN;in vec2 vUv;in vec4 vC;out vec4 o;uniform vec3 cameraPosition;uniform sampler2D uMap;uniform sampler2D uNrm;uniform sampler2D uMR;uniform vec4 uHas;uniform vec4 uTone;uniform vec2 uGrain;uniform vec3 uKeyDir;uniform vec3 uRimDir;uniform vec3 uKey;uniform vec3 uRim;${GIVE}${LOOK}
void main(){
  vec3 v=normalize(cameraPosition-vW),N=normalize(vN);if(dot(N,v)<0.)N=-N;vec4 b=uHas.x>.5?texture(uMap,vUv):vec4(1.);vec2 m=(uHas.z>.5?texture(uMR,vUv).gb:vec2(1.))*uGrain;vec3 n=N,t=texture(uNrm,vUv).xyz*2.-1.;t.y*=uHas.w;
  vec3 px=dFdx(vW),py=dFdy(vW);vec2 ux=dFdx(vUv),uy=dFdy(vUv);vec3 A=cross(py,N),C=cross(N,px),T=A*ux.x+C*uy.x,B=A*ux.y+C*uy.y;float k=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20));if(uHas.y>.5)n=normalize(T*k*t.x+B*k*t.y+N*t.z);
  vec3 base=(b.rgb*b.rgb*(b.rgb*.305306+.682171)+b.rgb*.012523)*uTone.rgb;float a=clamp(b.a*uTone.a,0.,1.),metal=clamp(m.y,0.,1.),rough=max(.0144,m.x*m.x),nv=clamp(dot(n,v),.03,1.),f=.04+.96*pow(1.-nv,5.);f=2.*f/(1.+f);
  vec3 p=(uFrame*vec4(vW,1.)).xyz,M=mat3(uFrame)*n,R=mat3(uFrame)*reflect(-v,n);float wide;vec3 L=image(p,R,rough,wide)+disc(p,R,rough),lit=textureLod(uCap,soft(p,M),7.).rgb+discOn(p,M)+uKey*max(dot(n,uKeyDir),0.)+uRim*max(dot(n,uRimDir),0.);
  vec3 back=mix(vec3(f),max(base,vec3(f)),a*metal);o=vec4(give(base*(1.-metal)*lit*a*(1.-f)+L*back).rgb,1.-(1.-a)*(1.-f));
}`
export const workGlass = (u: Uniforms, s: (Skin & { tone: THREE.Vector4 }) | null = null) => (s ? raw(WORK_VS, TINT_FS, { ...u, uMap: { value: s.map }, uNrm: { value: s.nrm }, uMR: { value: s.mr }, uHas: { value: new THREE.Vector4(s.map ? 1 : 0, s.nrm ? 1 : 0, s.mr ? 1 : 0, s.up ? 1 : -1) }, uTone: { value: s.tone }, uGrain: { value: s.own?.grain ?? new THREE.Vector2(0.04, 0) } }, { side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }) : glassMaterial(u, u as Lighting, new THREE.Vector2(-1, 0)))

export interface Cover { /** Its glow beside the lamps comes from the stored light alone and runs out softly (soft.ts). */ soft?: boolean; /** It holds the small lamps on the posts at the Mouth (soft.ts). */ post?: boolean; /** Its roughness is drawn together round the first number, to the second's part of its spread, where the lamps share one highlight (Low and Medium); as it is where nothing is told. */ even?: readonly [number, number]; /** How much of what the lamps themselves would show in this skin is shown, 0 to 1; 1 where nothing is told. What a room mirrors otherwise, the light picture and the works keep all of theirs. */ gleam?: number; /** It shows the gleam of the lamps in the list of its place, and none of the others together or of the small flames: a wide smooth floor draws those as scratches, where the direction they come from changes from one cell to the next. */ named?: boolean; colour: THREE.IUniform | null; normal: THREE.IUniform | null; orm: THREE.IUniform | null; rm: boolean; metres: [number, number]; normalScale: number; tint: [number, number, number]; rough: number; metal: number; f0: number; cut: number; glow: [number, number, number] | null; glowAll: [number, number, number] | null; twoSided: boolean; adds?: boolean; breathes?: boolean; /** Its glowing shapes are balls: they look round. */ ball?: boolean; /** Lit by the running metal of the Fire (0), or that metal itself (1, and 2 under painted bars; molten.ts). */ molten?: number | null }
export interface Kind { cut?: boolean; beams?: boolean; two?: boolean; three?: boolean; few?: boolean; molten?: boolean }
export const ALWAYS: readonly Kind[] = [{}, { cut: true }, { beams: true }, { beams: true, cut: true }, { two: true }, { two: true, cut: true }]
/** The lowest floor has lamps and two panoramas at once. Its program is built with the others once that floor is open, and by nobody before. */
export const WITH_FIRE: readonly Kind[] = [{ beams: true, two: true }, { beams: true, two: true, molten: true }, { beams: true, molten: true }]
/** The open air has many lamps far apart. Built up front once visitors may go out. */
export const WITH_AIR: readonly Kind[] = [{ few: true }, { few: true, cut: true }]
export const kindsAt = (fire: boolean, air = false): readonly Kind[] => [...ALWAYS, ...(fire ? WITH_FIRE : []), ...(air ? WITH_AIR : [])]
export function kindOf(s: Pick<Cover, 'colour' | 'normal' | 'orm' | 'rm' | 'cut'>, light: Record<string, unknown>): Record<string, string> {
  const d: Record<string, string> = {}; for (const [name, on] of [['COLOUR', s.colour], ['NORMAL', s.normal], ['ORM', s.orm], ['RM', s.rm], ['CUT', s.cut], ['TWO', light.uCap2], ['THREE_', light.uCap3], ['BEAMS', light.uBeam && !light.uFew], ['APART', light.uWho], ['PAIR', light.uPair && !light.uWho], ['SHADED', light.uWho && light.uShade], ['FEW', light.uFew], ['ROWS', light.uRows]] as const) if (on) d[name] = ''
  return d
}
const NO_FIRE: Uniforms = { uNear: { value: (() => { const t = new THREE.Data3DTexture(new Uint8Array(4), 1, 1, 1); t.needsUpdate = true; return t })() }, uNearLow: { value: new THREE.Vector3() }, uNearPer: { value: new THREE.Vector3() }, uNearTone: { value: new THREE.Vector3() } }
export function roomMaterial(u: Uniforms, light: Lighting, map: THREE.IUniform, s: Cover, part: THREE.IUniform, shake: Uniforms | null = null, outer: { axis: readonly [number, number]; shell: boolean; bare?: boolean } | null = null, folk: Uniforms | null = null, floor: Uniforms | null = null, glints: Uniforms | null = null, chart: { kind: number; u: Uniforms } | null = null) {
  if (s.adds && s.colour) return raw(ROOM_VS, ADD_FS, { ...u, uFrame: light.uFrame, uColour: s.colour, uTile: { value: new THREE.Vector2(1 / s.metres[0], 1 / s.metres[1]) }, uGlow: { value: new THREE.Vector3(...(s.glow ?? [1, 1, 1])) } }, { side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor })
  const more = { ...(s.molten != null ? { MOLTEN: '' } : {}), ...(s.breathes && (s.glow || s.glowAll) ? { BREATHES: '' } : {}), ...(s.ball && (s.glow || s.glowAll) ? { BALL: '' } : {}), ...(shake ? { SHAKES: '' } : {}), ...(folk ? { FOLK: '' } : {}), ...(floor ? { POLISHED: '', ...(floor.uMirrored && { MIRRORED: '' }), ...(floor.uFarAt && { MANY: '' }), ...(floor.uPanes && { PANES: (floor.uPaneAt.value as unknown[]).length, POINTS: floor.uPoints.value as number }) } : {}), ...(glints ? { GLINTS: '' } : {}), ...(chart ? { CHART: chart.kind } : {}), ...(outer ? { OUTER: '', ...(outer.shell ? { SHELL: '' } : {}) } : {}) }
  const evens = !!u.uCalm && !!s.even && s.even[1] !== 1, byAlpha = !s.glowAll && !!s.glow && !!s.colour && !s.cut, g = s.glowAll ?? (byAlpha ? s.glow! : [0, 0, 0])
  return raw(ROOM_VS, ROOM_FS, { ...u, ...NO_FIRE, ...light, ...shake, ...folk, ...floor, ...glints, ...chart?.u, ...(outer && { uBell: { value: new THREE.Vector3(...outer.axis, outer.shell ? (outer.bare ? -1 : 0) : 1) } }), uLight: map, uPart: part, uColour: s.colour ?? NONE, uNormal: s.normal ?? NONE, uOrm: s.orm ?? NONE, uTile: { value: new THREE.Vector2(1 / s.metres[0], 1 / s.metres[1]) }, uFlat: { value: new THREE.Vector4(s.rough, s.metal, s.normalScale, s.f0) }, uTint: { value: new THREE.Vector3(...s.tint) }, uGlow: { value: new THREE.Vector3(...g) }, uCut: { value: new THREE.Vector2(s.cut, byAlpha ? 1 : 0) }, uGleam: { value: s.gleam ?? 1 }, ...(s.molten != null && { uMolten: { value: s.molten }, uLive: { value: new THREE.Vector3(...LIVE) } }), ...(evens && { uEven: { value: new THREE.Vector2(...s.even!) } }) }, { defines: { ...kindOf(s, light), ...(u.uCalm && { CALM: '' }), ...(evens && { EVEN: '' }), ...(s.named && { NAMED: '' }), ...(s.soft && { SOFT: '' }), ...(s.post && { POST: '' }), ...(light.uDisc && { DISC: '' }), ...more }, side: s.twoSided ? THREE.DoubleSide : THREE.FrontSide, alphaToCoverage: !!s.cut })
}
const NONE: THREE.IUniform = { value: null }
