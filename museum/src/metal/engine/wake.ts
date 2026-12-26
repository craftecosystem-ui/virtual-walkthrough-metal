export const MOMENT = {
  inner: 1.8, outer: 3.6, still: 0.12, breaths: 12, away: 0.6,
  round: 13, swing: 6.5, glint: [6, 9] as const, length: 21, fade: 1.6,
  tone: { gain: 0.05, rise: 4, fall: 7 },
}
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

export interface Said { time: number; strength: number; from: number; tone: number; glow: number }
export class Wake {
  private waited = 0
  private armed = true
  private at = -1
  private hold = 1
  private from = 0
  readonly said: Said = { time: -1, strength: 0, from: 0, tone: 0, glow: 0 }
  get awake() { return this.at >= 0 }
  step(x: number, z: number, pace: number, dt: number, calm = false): Said | null {
    const d = Math.hypot(x, z), here = d > MOMENT.inner && d < MOMENT.outer, still = here && pace < MOMENT.still
    if (this.at < 0) {
      if (!still) { if (!here || pace > MOMENT.away) this.armed = true; this.waited = 0; return null }
      if (!this.armed) return null
      this.waited += dt
      if (this.waited < MOMENT.breaths) return null
      this.at = 0; this.hold = 1; this.waited = 0; this.armed = false; this.from = Math.atan2(x, -z)
    }
    this.at += dt
    if (!still || this.hold < 1) this.hold = Math.max(0, this.hold - dt / MOMENT.fade)
    if (this.at >= MOMENT.length || this.hold <= 0) { this.at = -1; this.said.time = -1; this.said.strength = this.said.tone = this.said.glow = 0; return this.said }
    const T = MOMENT.tone, s = this.said, end = smooth(MOMENT.length, MOMENT.length - T.fall, this.at) * this.hold
    s.time = this.at; s.from = this.from; s.strength = calm ? 0 : this.hold
    s.tone = T.gain * smooth(0, T.rise, this.at) * end
    s.glow = calm ? 0.12 * smooth(0, 8, this.at) * end : 0
    return s
  }
}

export const swingAt = (time: number, turn: number) => { const t = time - turn * MOMENT.round; return smooth(0, 0.8, t) * smooth(MOMENT.swing, 1.2, t) }

export const MOMENT_DROPS = `
uniform vec4 uMoment;
vec3 moment(vec3 p,vec3 hang){if(uMoment.y<=0.)return p;float deep=max(hang.z-p.y,0.);vec2 from=p.xz-hang.xy;float a=atan(from.x,-from.y),turn=abs(mod(a-uMoment.z+3.14159265,6.2831853)-3.14159265)/3.14159265,t=uMoment.x-turn*${MOMENT.round.toFixed(1)};
float on=smoothstep(0.,.8,t)*(1.-smoothstep(1.2,${MOMENT.swing.toFixed(1)},t))*uMoment.y;vec2 away=from/max(length(from),1e-4),along=vec2(-away.y,away.x);p.xz+=(away*sin(t*4.6)+along*sin(t*6.1)*.6)*.020*on*deep;return p;}
`
export const MOMENT_GOLD = `
uniform vec4 uMoment;
float glint(float y,float grain){float t=(uMoment.x-${MOMENT.glint[0].toFixed(1)})/${MOMENT.glint[1].toFixed(1)};float d=(y-mix(3.2,15.8,t))/.9;return grain*exp(-d*d)*smoothstep(0.,.12,t)*(1.-smoothstep(.85,1.,t))*uMoment.y*.55;}
`
