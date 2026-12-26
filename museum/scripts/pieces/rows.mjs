/** The word of a source that names no owner. Such works are not taken: the owner of the museum decided so. */
export const UNNAMED = 'Owner not named by the source.'
export const unnamed = (w) => [w.owner, w.holder, w.credit].some((v) => typeof v === 'string' && v.toLowerCase().includes(UNNAMED.toLowerCase().slice(0, -1)))

/** The line of a label that says the museum is not told. */
export const saysUntold = (label) => /does not (tell|name)\b[^.]*\bmuseum\b/.test(label?.unknown ?? '')

/** An empty holder says the same as that word. Only the works of `kept` stay without a named owner, and only while their label says so. */
export function ownerless(works, kept, labels) {
  const none = new Set(works.filter((w) => unnamed(w) || !w.holder?.trim()).map((w) => w.id)), stale = kept.filter((id) => !none.has(id)), silent = kept.filter((id) => !saysUntold(labels[id]))
  if (stale.length) throw new Error(`owner-untold: ${stale.join(', ')} is not in the list of works or has a holder now; take it out`)
  if (silent.length) throw new Error(`owner-untold: the label of ${silent.join(', ')} does not say that the museum is not told`)
  return new Set([...none].filter((id) => !kept.includes(id)))
}

/** A row of the table of a case as the collection tells it: `centre` holds, so of the shift only the height is kept. */
export function ownOf(row) {
  const up = row.shift?.[1] ?? 0
  return { turn: row.turn, ...(row.centre ? { centre: row.centre, ...(up && { shift: [0, up, 0] }) } : row.shift && { shift: row.shift }), ...(row.seat_by_points && { points: true }) }
}
