// Shows each part of The Fire in the step its distance asks for. `files` are the loaded scenes of room.glb, middle.glb and far.glb, all in the room at once; `steps` is steps.json.
// While one stands in the level, meshes of middle and far without a part of steps.json stay hidden. The far list of the whole level, seen from above, is the engine's own matter.
// Written against three.js, not yet tried in the engine.
const REST = 0.8 // metres one must go back before a step changes again, so that nothing flickers at the border
export function stepping(files, steps) {
  const parts = steps.map(s => ({ s, now: -1, sets: files.map(f => { const q = []; f.traverse(o => { if (o.isMesh && o.name.endsWith('@' + s.part)) q.push(o) }); return q }) }))
  const ours = new Set(parts.flatMap(p => p.sets.flat()))
  files.slice(1).forEach(f => f.traverse(o => { if (o.isMesh && !ours.has(o)) o.visible = false }))
  const away = (s, x, z) => {
    if (s.at) return Math.hypot(x - s.at[0], z - s.at[2])
    const [a, b, r0, r1] = s.sector, r = Math.hypot(x, z), g = ((Math.atan2(x, -z) * 180) / Math.PI + 360) % 360
    if (g >= a && g <= b) return Math.max(r0 - r, r - r1, 0)
    return Math.min(...[a, b].map(e => { const u = Math.sin((e * Math.PI) / 180), v = -Math.cos((e * Math.PI) / 180), t = Math.min(r1, Math.max(r0, x * u + z * v)); return Math.hypot(x - u * t, z - v * t) }))
  }
  return (x, z) => {
    for (const p of parts) {
      const d = away(p.s, x, z), at = [p.s.near, p.s.middle].map((v, i) => v + (p.now >= 0 && p.now <= i ? REST : 0))
      const k = d < at[0] ? 0 : d < at[1] ? 1 : 2
      if (k === p.now) continue
      p.now = k
      p.sets.forEach((q, i) => q.forEach(o => { o.visible = i === k }))
    }
  }
}
