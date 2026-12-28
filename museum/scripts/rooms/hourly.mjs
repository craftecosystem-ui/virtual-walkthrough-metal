/**
 * What the evening's panorama shows of its lamps and soft lights has to be in the panorama of another hour too. A lamp that is missing there would be missing in every metal that mirrors it.
 */
const LUM = [0.2126, 0.7152, 0.0722], lum = (p, i) => LUM[0] * p.data[i * 3] + LUM[1] * p.data[i * 3 + 1] + LUM[2] * p.data[i * 3 + 2]
/** The brightest point round a direction (east, up, south), within `wide` points. The first row looks down, the middle column north. */
export function peak(p, [x, y, z], wide = 2) {
  const l = Math.hypot(x, y, z), row = Math.floor((Math.asin(y / l) / Math.PI + 0.5) * p.h), col = Math.floor((Math.atan2(x, -z) / (2 * Math.PI) + 0.5) * p.w); let m = 0
  for (let j = -wide; j <= wide; j++) for (let i = -wide; i <= wide; i++) m = Math.max(m, lum(p, Math.min(p.h - 1, Math.max(0, row + j)) * p.w + ((col + i + p.w) % p.w)))
  return m
}
/** The direction of a compass bearing and a height, both in degrees. */
export const towards = ([az, el]) => { const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180; return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)] }
/**
 * The lamps and soft lights that shine by evening and not at the other hour, by name. `lamps`: those of the room; one that the evening does not show, because something stands before it, is not asked for.
 * `soft`: the wide lights round a room, told in added.json; they shine by night as by evening, and by day the day is there instead.
 */
export function absent(evening, other, eye, lamps, soft = [], hour = 'night') {
  const out = []
  lamps.forEach((l, i) => { const d = l.at.map((v, k) => v - eye[k]); if (Math.hypot(...d) < 0.3) return; const was = peak(evening, d), now = peak(other, d); if (was > 1.5 && now < 0.6 * was) out.push(`${l.kind ?? 'lamp'} ${i} at ${l.at.join(' ')}: ${was.toFixed(1)} by evening, ${now.toFixed(1)}`) })
  if (hour === 'night') for (const s of soft) { const d = towards(s.from), was = peak(evening, d, 0), now = peak(other, d, 0); if (now < 0.7 * was) out.push(`the soft light "${s.name}": ${was.toFixed(2)} by evening, ${now.toFixed(2)}`) }
  return out
}
/** Of all that shines by evening, listed or not, the share that has gone out at the other hour. A lost row of lamps, or a bell that carries them, is seen here. The brightest place of the evening's sky, at the Lip, has 2.4. */
export function goneOut(evening, other, bright = 2.5) {
  let was = 0, gone = 0
  for (let i = 0; i < evening.w * evening.h; i++) { const a = lum(evening, i); if (a < bright) continue; was++; if (lum(other, i) < 0.4 * a) gone++ }
  return was ? gone / was : 0
}
