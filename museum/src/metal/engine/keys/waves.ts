import { WAVE } from '../../world/voice'

/** So many waves run at once; one more only sounds. After LIFE seconds a wave has run out everywhere, and the leaves hang as they hung. */
export const MANY = 4, LIFE = 14
/** A leaf stands out from the wall by so many degrees; it swings so many times a second and comes to rest. The numbers of leaves.py. */
export const SWING = { most: 38, turns: 0.9, fade: 1.1, reach: 106, end: [5.5, 7] as const }
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
/** The same as in the shader below, for the tests. */
export function leanAt(t: number, far: number) { const d = t - far / WAVE.speed; return d <= 0 ? 0 : SWING.most * Math.exp(-far / SWING.reach) * Math.exp(-d / SWING.fade) * Math.sin(Math.PI * SWING.turns * d) ** 2 * Math.min(1, d / 0.12) ** 0.5 * (1 - smooth(...SWING.end, d)) }

const f = (n: number) => (Number.isInteger(n) ? n.toFixed(1) : String(n))
/** uv2: way along the wall / 128, metres below the hinge; uv3: bearing of the leaf / 360, distance from the hinge's plane + .5. Horns and garlands have only their way.
 *  uWave: seconds since the stroke (below 0: none), its way along the wall, its half of the ring, and 1 for a wave that runs, 0 for a gleam everywhere at once. */
export const WAVES_VS = `
in vec2 uv2;in vec2 uv3;uniform vec4 uWave[${MANY}];out float vGlow;
void wave(inout vec3 p,inout vec3 n){
  float th=0.,way=uv2.x*128.;vGlow=0.;
  for(int i=0;i<${MANY};i++){vec4 w=uWave[i];if(w.x<0.||p.x*w.z<=0.)continue;float far=abs(way-w.y),d=w.x-w.w*far/${f(WAVE.speed)};if(d<=0.)continue;
    float fade=mix(1.,exp(-far/${f(SWING.reach)}),w.w),s=sin(${f(Math.PI * SWING.turns)}*d);vGlow+=w.w>.5?fade*smoothstep(0.,.15,d)*exp(-d/1.2):.6*smoothstep(0.,1.2,d)*exp(-max(d-1.2,0.)/1.4);
    th+=w.w*${f(SWING.most)}*fade*exp(-d/${f(SWING.fade)})*s*s*sqrt(min(1.,d/.12))*(1.-smoothstep(${f(SWING.end[0])},${f(SWING.end[1])},d));}
  if(uv2.y<=0.||th<=0.)return;th=radians(min(th,50.));
  float b=uv3.x*6.2831853,h=uv2.y,q=uv3.y-.5,s=sin(th),c=cos(th);vec3 out_=vec3(sin(b),0.,-cos(b)),up=vec3(0.,1.,0.);
  p+=out_*(h*s+q*(c-1.))+up*(h*(1.-c)+q*s);float a=dot(n,out_),e=n.y;n+=out_*(a*c-e*s-a)+up*(a*s+e*c-e);
}`
/** Light that runs with the wave: the metal answers in its own colour, a little warmer. */
export const WAVES_FS = `
in float vGlow;uniform float uAnswer;
vec3 answered(vec3 o,vec3 base){float g=vGlow*uAnswer;return o*(1.+.8*g)+base*vec3(1.,.76,.45)*(.22*g);}`
/** The skins that take part, and how brightly: the leaves, the rims of the horns, the engraved bands behind them. */
export const ANSWERS: Record<string, number> = { 'v-leaf': 1, 'v-horn': 0.6, 'v-garland': 1.8 }
