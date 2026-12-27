/** The licences under which a model may be shown: the name on its label, the name in the collection, and the page that says what it means. Every other one is refused, share-alike and non-commercial with them. */
const KNOWN = {
  'CC0 1.0': ['CC0', 'https://creativecommons.org/publicdomain/zero/1.0/'],
  CC0: ['CC0', 'https://creativecommons.org/publicdomain/zero/1.0/'],
  'CC BY 4.0': ['CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'],
  'Public domain': ['Public domain', 'https://creativecommons.org/publicdomain/mark/1.0/'],
}
/** Works without an open licence whose owner allowed this museum, and nobody else, to show them. No licence page belongs to them, nothing of them is offered to take away, and their holder is always named. The same list stands in world/collection.ts. */
export const PERMITTED = 'Shown by permission of the owner', BY_PERMISSION = ['02ec408b']
export const licenceOf = (name) => (name === PERMITTED ? PERMITTED : Object.hasOwn(KNOWN, name ?? '') ? KNOWN[name][0] : undefined)
/** The museum without its town. */
const house = (holder) => (holder ?? '').split(',')[0].trim()

/** Why the facts of a label do not allow the work to be taken; empty when they do. The mark “Public domain” counts only from the museum that holds the work, and its credit says so. */
export function licenceFaults(id, f) {
  const out = [], own = licenceOf(f.licence); if (!own) return [`${id}: the licence “${f.licence}” is not one that may be shown`]
  if (own === PERMITTED) {
    if (!BY_PERMISSION.includes(id)) out.push(`${id}: no permission of its owner is known`)
    if (f.licenceLink) out.push(`${id}: shown by permission, and yet it names the page of a licence`)
    if (!f.holder?.trim() || !f.credit?.includes(f.holder)) out.push(`${id}: shown by permission, but its credit does not name who allowed it`)
    if (!f.credit?.includes(PERMITTED)) out.push(`${id}: its credit does not say “${PERMITTED}”`)
    if (!/^https:\/\//.test(f.link ?? '')) out.push(`${id}: shown by permission, but without a link to its page`)
    return out
  }
  if (BY_PERMISSION.includes(id)) out.push(`${id}: its owner gave a permission to this museum alone, not ${f.licence}`)
  if (f.licenceLink?.replace(/^http:/, 'https:') !== KNOWN[f.licence][1]) out.push(`${id}: the link of its licence is not that of ${f.licence}`)
  if (own !== 'Public domain') return out
  const by = house(f.holder), line = `Public domain, ${by}`
  if (!by) out.push(`${id}: marked “Public domain”, but no museum is named that holds it`)
  else { if (f.author !== by) out.push(`${id}: “Public domain” counts only when the museum that holds the work gives the model: ${by}, not ${f.author}`); if (!f.credit?.includes(line)) out.push(`${id}: its credit does not say “${line}”`) }
  if (!/^https:\/\//.test(f.link ?? '')) out.push(`${id}: marked “Public domain”, but without a link to the work`)
  return out
}
/** A work that waits for a permission bears the reason in `held`, in its label, its facts or the list of works. It is left out, and a line names it. */
export const heldBack = (id, ...told) => told.filter((o) => o && 'held' in o).map((o) => `${id} is held back and left out: ${typeof o.held === 'string' && o.held ? o.held : 'no reason told'}`)
