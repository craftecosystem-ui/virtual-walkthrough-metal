import { MOON_AT } from './hours'
/** The lines that rain and storm add to the programs of the air, the sky and the rooms. Each waits behind uCloudy, uRain or uStorm.z, which are nothing in clear weather: then the picture is reckoned as it always was. */
export const WEATHER = 'uniform float uCloudy;uniform float uRain;uniform vec4 uStorm;uniform vec4 uBolt;\n'
/** The grey of a covered sky at each hour. Needs HOURS. */
export const GREY = `vec3 greyAt(float e){float s=.75+.45*exp(-max(e,0.)/14.);return mix(mix(vec3(.066,.058,.072),vec3(.0125,.0165,.025),uHours.x),vec3(.19,.21,.24),uHours.y)*s*mix(1.,.62,uStorm.x);}\n`
/** Rain fills the air: what is far off goes into it. By day less than half as thick, and a flash lights it less: against a bright sky the great bell would else be gone in white. */
export const THICK = `if(uCloudy>0.){float w_=uCloudy*(.35+.65*uRain);k=1.-(1.-k)*exp(-l*.0026*w_*(1.+.9*uStorm.x)*mix(1.,.45,uHours.y));a_=mix(a_,greyAt(0.)*(1.+mix(2.,.7,uHours.y)*uStorm.z),uCloudy*.85);}`
/** One over the length of the way to the moon on the ground: toward it the sea of clouds is up to three times as bright (nightAt). */
const WEST = (1 / Math.hypot(MOON_AT[0], MOON_AT[2])).toFixed(6)
/** The covered sky: banks that drift, darker in a storm, lit from within by a flash. At the horizon the flash is the same from above and from below, so that no line stands there. Needs skyCloud, uTime and the MOON of NIGHT. */
export const COVERED = `
vec3 covered(vec3 c,vec3 d){
  float e=degrees(asin(clamp(d.y,-1.,1.)));vec3 g=greyAt(e);float t=uTime*(.006+.016*uStorm.x);
  if(d.y>0.){vec2 q=d.xz/(d.y+.16);float a=skyCloud(q*.55+vec2(t,t*.4)),b=skyCloud(q*1.7+a*1.3+vec2(t*1.6,3.));float p=smoothstep(.22,.78,a*.62+b*.38);g*=mix(1.,.52+.86*p,smoothstep(0.,.16,d.y));
    if(uStorm.z>0.){p=mix(.5,p,smoothstep(0.,.16,d.y));g+=vec3(.60,.72,.96)*uStorm.z*(.10+1.15*pow(max(dot(d,uBolt.xyz),0.),uBolt.w))*(.35+1.1*p*p);}}
  else{float l=dot(c,vec3(.2126,.7152,.0722)),w=smoothstep(-.6,1.,dot(d.xz,MOON.xz)/max(length(d.xz),1e-4)*${WEST}),m=mix(mix(.115,.0143+.0341*w*w,uHours.x),.30,uHours.y),n=1.-exp(e/2.5),b=clamp(l/m,.45,1.7);g=mix(g,g*b,n);if(uStorm.z>0.)g+=vec3(.60,.72,.96)*uStorm.z*mix((.10+1.15*pow(max(dot(d,uBolt.xyz),0.),uBolt.w))*.625,.07,1.-exp(e/5.))*mix(1.,b,n);}
  return mix(c,g,min(uCloudy*1.04,1.));}
`
/** How much of the open sky is over a place: nothing under the great bell, all of it on the bridge, before the wall and on the crown. The hull in a few straight pieces, its rim a metre soft. */
export const OVER = `float over(vec3 p){float r=length(p.xz),y=p.y,w=y<13.2?60.:y<22.?mix(60.3,51.,(y-13.2)/8.8):y<33.?mix(51.,40.,(y-22.)/11.):y<45.?mix(40.,34.3,(y-33.)/12.):y<57.?mix(34.3,31.,(y-45.)/12.):mix(31.,25.4,min((y-57.)/7.8,1.));return y>64.6?1.:smoothstep(-.6,.5,r-w);}\n`
