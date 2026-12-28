/** The rooms a part of the look is for: "changed" in its name, those of the list; "same", all others; neither, all. A name in the list that ends in * stands for every room that begins so. */
export function sideOf(views, of = '', changed = '') {
  const want = /\b(changed|same)\b/.exec(of)?.[1]; if (!want) return views
  const l = changed.split(',').map((c) => c.trim()).filter(Boolean); if (!l.length) throw new Error(`"${of}" needs the list of the changed rooms`)
  const in_ = (r, c) => (c.endsWith('*') ? r.startsWith(c.slice(0, -1)) : r === c), none = l.filter((c) => !views.some((r) => in_(r, c))); if (none.length) throw new Error(`no such room: ${none.join(', ')}`)
  return views.filter((r) => l.some((c) => in_(r, c)) === (want === 'changed'))
}
/** The rooms of one share out of several, each share with about as many views: `of` is a name that ends in "-1-3", the first of three. Without such an end, all rooms. */
export function shareOf(views, of = '') {
  const rooms = [...new Set(views)], m = /-(\d+)-(\d+)$/.exec(of); if (!m) return rooms
  const l = Array.from({ length: Number(m[2]) }, () => ({ n: 0, rooms: new Set() })), count = (r) => views.filter((v) => v === r).length
  for (const r of [...rooms].sort((a, b) => count(b) - count(a) || (a < b ? -1 : 1))) { const s = l.reduce((a, b) => (b.n < a.n ? b : a)); s.n += count(r) + 1; s.rooms.add(r) }
  const mine = l[Number(m[1]) - 1]; if (!mine) throw new Error(`there is no share "${of}"`); return rooms.filter((r) => mine.rooms.has(r))
}
