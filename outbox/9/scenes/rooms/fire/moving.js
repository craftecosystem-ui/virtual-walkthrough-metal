// Moves the parts of The Fire named in motion.json. A moving part is every mesh whose name ends in `@<part>`.
// Three kinds: turn (whole turns), swing (degrees, out and back), stretch (the upper bag of the bellows grows and sinks along its axis).
// Only matrices change, so it costs nothing on the card. Not yet tried in the engine.
const ease = {
  sway: t => 0.5 - 0.5 * Math.cos(t * 6.28318),
  // a cam lifts for two thirds of the time, then the head falls by its weight
  'lift and fall': t => (t < 0.68 ? Math.sin((t / 0.68) * 1.5708) : Math.max(0, 1 - ((t - 0.68) / 0.17) ** 2)),
}
export function moving(THREE, room, parts, { calm = false } = {}) {
  const jobs = parts.map(p => {
    const nodes = []
    room.traverse(o => { if (o.isMesh && o.name.endsWith('@' + p.part)) { o.matrixAutoUpdate = false; nodes.push(o) } })
    const at = new THREE.Vector3(...p.at), axis = new THREE.Vector3(...p.axis).normalize()
    return { p, nodes, there: new THREE.Matrix4().makeTranslation(at.x, at.y, at.z), back: new THREE.Matrix4().makeTranslation(-at.x, -at.y, -at.z), axis }
  })
  const m = new THREE.Matrix4()
  return {
    tick(time) {
      if (calm) return
      for (const j of jobs) {
        const { p } = j, t = (time / p.period) % 1
        if (p.kind === 'turn') m.makeRotationAxis(j.axis, t * 6.28318)
        else if (p.kind === 'swing') m.makeRotationAxis(j.axis, (ease[p.ease](t) * p.angle * Math.PI) / 180)
        else m.makeScale(1, p.low + (1 - p.low) * ease[p.ease](t), 1)
        m.premultiply(j.there).multiply(j.back)
        for (const o of j.nodes) { o.matrix.copy(m); o.matrixWorldNeedsUpdate = true }
      }
    },
  }
}
// The embers breathe: put this after the glow is read, `at` is the place in the world in metres.
export const embers = `
float breathe(vec3 at, float time) {
  vec2 p = at.xz / 2.4;
  float a = sin(p.x * 2.1 + time * .05 * 6.3 + 1.7 * sin(p.y * 1.3)) * sin(p.y * 1.7 - time * .031 * 6.3 + 1.1 * sin(p.x * 1.9));
  return mix(.55, 1.45, .5 + .5 * a);
}`
