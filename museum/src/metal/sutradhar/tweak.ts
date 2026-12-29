/** Places in the museum's programs where a setting puts a line of its own. Without that setting the text stays as it was made, to the letter. */
/** `k` may be a piece of the program instead of a number: one that differs from hour to hour. */
export type K = number | string
const num = (k: K) => (typeof k === 'string' ? k : k.toFixed(4))
export interface Place { at: string; put: (k: never) => string }
export const TWEAKED = {
  /** The end of the last pass (engine/post.ts). */
  grade: { at: 'o=vec4(d*uFade+g/255.,1.);', put: (k: number) => `d=clamp((d-.42)*${num(k)}+.42,0.,1.);o=vec4(d*uFade+g/255.,1.);` },
  /** Round the sun, whether the sky is reckoned or is the picture a room brings (engine/sky.ts, FS): the last line before `give`. */
  sun: { at: '\no=give(c);}', put: (k: K) => `\n{float a=max(dot(d,uSun),0.);c*=mix(1.,${num(k)},pow(a,64.));}\no=give(c);}` },
  /** The glow of the evening on the side of the sun, above the horizon. */
  glow: { at: '\no=give(c);}', put: (k: K) => `\nc*=mix(1.,${num(k)},(1.-uHours.x)*skySide(d)*smoothstep(-.05,.02,d.y));\no=give(c);}` },
  /** Cloud over the sky, after sun and stars, so that it hides them. It thins out towards the horizon, where the sky keeps its colours. */
  veil: { at: '\no=give(c);}', put: (k: K) => `\nif(d.y>.0){float v=skyCloud(d.xz/(d.y+.18)*2.3+uTime*.0006),w=smoothstep(.75-.6*${num(k)},1.05-.6*${num(k)},v)*smoothstep(.0,.16,d.y)*min(1.,${num(k)}*1.6);c=mix(c,skyAt(normalize(vec3(d.x,.06,d.z)))*(.5+.5*v),w*.92);}\no=give(c);}` },
  /** The face of the moon (engine/hours.ts): how large, how far round it the program looks for it, and which part of it is lit, by the angle of the sun. */
  moon: { at: 'dot(o,U))*sqrt(z)/', put: (k: number) => `dot(o,U))*sqrt(z)/${num(k)}/` },
  round: { at: 'uMoonOn>0.&&m>.98', put: () => 'uMoonOn>0.&&m>.9' },
  phase: { at: '*vec3(.93,.86,.71);return mix(c,l', put: (k: number) => `*vec3(.93,.86,.71)*(.02+.98*smoothstep(-.05,.14,p.x*2.06*${num(Math.sin(k))}+sqrt(max(0.,1.-r*r))*${num(Math.cos(k))}));return mix(c,l` },
  /** No star shines through a larger moon. */
  stars: { at: 'max(a-7.25,0.)', put: (k: number) => `max(a-${num(6.75 * k + 0.5)},0.)` },
  /** The clouds below. */
  wind: { at: 'vec2(uTime*.002,0.)', put: (k: number) => `vec2(uTime*${(0.002 * k).toFixed(6)},0.)` },
  /** The surface of one work (engine/metal.ts, WORK_FS). */
  has: { at: 'uniform float uLampOn;', put: () => 'uniform float uLampOn;uniform vec4 uFinish;' },
  tint: { at: '+b.rgb*.012523;', put: () => '+b.rgb*.012523;base*=uFinish.rgb;' },
  rough: { at: 'rough=clamp(m.g,.08,1.)', put: () => 'rough=clamp(m.g*uFinish.w,.08,1.)' },
} satisfies Record<string, Place>
export function tweak<T extends K>(fs: string, p: { at: string; put: (k: T) => string }, k: NoInfer<T>): string {
  if (fs.split(p.at).length !== 2) throw new Error('the program has changed')
  return fs.replace(p.at, () => p.put(k))
}
