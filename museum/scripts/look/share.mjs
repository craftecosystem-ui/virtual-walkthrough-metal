/** The rooms of one share out of several, each share with about as many views: `of` is a name that ends in "-1-3", the first of three. Without such an end, all rooms. */
export function shareOf(views, of = '') {
  const rooms = [...new Set(views)], m = /-(\d+)-(\d+)$/.exec(of); if (!m) return rooms
  const l = Array.from({ length: Number(m[2]) }, () => ({ n: 0, rooms: new Set() })), count = (r) => views.filter((v) => v === r).length
  for (const r of [...rooms].sort((a, b) => count(b) - count(a) || (a < b ? -1 : 1))) { const s = l.reduce((a, b) => (b.n < a.n ? b : a)); s.n += count(r) + 1; s.rooms.add(r) }
  const mine = l[Number(m[1]) - 1]; if (!mine) throw new Error(`there is no share "${of}"`); return rooms.filter((r) => mine.rooms.has(r))
}
