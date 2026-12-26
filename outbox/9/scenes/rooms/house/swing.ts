// The empty swing before the great fire of the west: it moves by itself, slowly, and never twice the same way.
// Read `motion.json`: `parts[0]` names the hinge (`at`, `axis`, `period`), `shade` the dark patch on the floor under it.
// Every mesh whose name ends in `@swing` turns about the hinge by `angle(time)` radians. Its own shadow is not in the baked light.
export const SWING = {
  period: 3.24, // seconds there and back: a pendulum of 2.6 m
  least: 0.7, most: 2.6, // degrees to one side
  near: 2.2, stir: 0.9, forget: 14, // somebody within 2.2 m stirs it by up to 0.9 degrees more; that dies away in about 14 s
  creak: { from: 1.7, long: 0.34, gain: 0.035, low: 310, high: 470 }, // heard only when it swings wide
}
const rad = Math.PI / 180, turn = 2 * Math.PI
// periods without a common measure: their sum does not come round again
const drift = (t: number) => 0.5 + (Math.sin(t / 7.31) + Math.sin(t / 11.83 + 1.1) + Math.sin(t / 19.07 + 2.6)) / 6
const late = (t: number) => 0.55 * Math.sin(t / 23.9) + 0.35 * Math.sin(t / 14.57 + 0.8)
const wide = (t: number) => SWING.least + (SWING.most - SWING.least) * drift(t)

export class Swing {
  private stirred = 0
  private side = 0
  private struck = -9
  private pitch = 0
  /** Radians about the hinge. */
  angle = 0
  /** Loudness of the creak now, 0 when silent, and its pitch in hertz. */
  creak = { gain: 0, hertz: SWING.creak.low }
  /** time in seconds, away: metres from the visitor to the swing, pace: metres a second; calm: the visitor asked for less movement. */
  step(time: number, dt: number, away = Infinity, pace = 0, calm = false) {
    if (calm) { this.angle = 0; this.creak.gain = 0; return this }
    if (away < SWING.near) this.stirred += (Math.min(1, pace) - this.stirred) * Math.min(1, dt * 0.8) * (pace > this.stirred ? 1 : 0)
    this.stirred *= Math.exp(-dt / SWING.forget)
    const most = wide(time) + SWING.stir * this.stirred, phase = (turn * time) / SWING.period + late(time)
    this.angle = most * rad * Math.sin(phase)
    const side = Math.sign(Math.cos(phase)), C = SWING.creak
    // the ring grates in its hook where the swing turns back; out and back sound a little different
    if (this.side && side !== this.side && most > C.from) { this.struck = time; this.pitch = C.low + (C.high - C.low) * (0.5 + 0.5 * Math.sin(time * 1.7)) * (side > 0 ? 1 : 0.8) }
    this.side = side
    const s = (time - this.struck) / C.long
    this.creak.gain = s >= 0 && s < 1 ? C.gain * Math.sin(Math.PI * s) ** 2 * Math.min(1, (most - C.from) / 0.8) : 0
    this.creak.hertz = this.pitch * (1 + 0.06 * s)
    return this
  }
}

/** The uniform for the floor: how far the board has moved over it, in metres. */
export const moved = (angle: number, hangs: number) => Math.sin(angle) * hangs

// For the skin named in `shade.floor`: multiply the baked light by swingShade(world position). uSwing = (x, z of `at`, moved(), dark); uAlong = `along` in plan
export const SWING_SHADE = `
uniform vec4 uSwing; uniform vec2 uAlong;
float swingShade(vec3 p){vec2 q=p.xz-uSwing.xy;vec2 o=vec2(-uAlong.y,uAlong.x);
vec2 d=abs(vec2(dot(q,uAlong),dot(q,o)-uSwing.z))-vec2(.775,.29);
float s=length(max(d,0.))+min(max(d.x,d.y),0.);return 1.-uSwing.w*(1.-smoothstep(-.17,.17,s));}
`
