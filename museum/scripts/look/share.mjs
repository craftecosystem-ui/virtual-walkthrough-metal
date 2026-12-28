/** The rooms a part of the look is for: "changed" in its name, those of the list; "same" or "sample", all others; none of them, all. A name in the list that ends in * stands for every room that begins so. `known`: every room that has a view; a sample leaves some of them out, and they may still be named. */
export function sideOf(views, of = '', changed = '', known = views) {
  const want = /\b(changed|same|sample)\b/.exec(of)?.[1]; if (!want) return views
  const l = changed.split(',').map((c) => c.trim()).filter(Boolean); if (!l.length) throw new Error(`"${of}" needs the list of the changed rooms`)
  const in_ = (r, c) => (c.endsWith('*') ? r.startsWith(c.slice(0, -1)) : r === c), none = l.filter((c) => !known.some((r) => in_(r, c))); if (none.length) throw new Error(`no such room: ${none.join(', ')}`)
  return views.filter((r) => l.some((c) => in_(r, c)) === (want === 'changed'))
}
/** The rooms of one share out of several, each share with about as many views: `of` is a name that ends in "-1-3", the first of three. Without such an end, all rooms. */
export function shareOf(views, of = '') {
  const rooms = [...new Set(views)], m = /-(\d+)-(\d+)$/.exec(of); if (!m) return rooms
  const l = Array.from({ length: Number(m[2]) }, () => ({ n: 0, rooms: new Set() })), count = (r) => views.filter((v) => v === r).length
  for (const r of [...rooms].sort((a, b) => count(b) - count(a) || (a < b ? -1 : 1))) { const s = l.reduce((a, b) => (b.n < a.n ? b : a)); s.n += count(r) + 1; s.rooms.add(r) }
  const mine = l[Number(m[1]) - 1]; if (!mine) throw new Error(`there is no share "${of}"`); return rooms.filter((r) => mine.rooms.has(r))
}
/** One room of each storey, of the bells, of the Lip, of The Hold and of the open air. */
export const HALLS = ['fire', 'round', 'house', 'market', 'field', 'voice', 'body', 'sky', 'lamp', 'crown', 'copper', 'lip', 'hold-bridge', 'outside']
/** What is drawn once more of rooms whose files were drawn before and are the same since: the first view of one room in each hall, and on every storey of the shaft its gate and the way in through it; and every view marked `fresh`, which no early look has drawn. */
export const sampleOf = (views) => views.filter((v) => v.fresh || (v.room.startsWith('shaft-') ? v.name === 'gate' || v.name === 'jamb' : HALLS.includes(v.room) && views.find((q) => q.room === v.room) === v))
