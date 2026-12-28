/** How many triangles one view may draw in all, the floor's mirror counted with it, unless heavy.json names the view and its reason: { "<room>-<view>": { "most": 1400000, "why": "..." } }. "high" is a number for High alone: Low and Medium keep "most", or the million where there is none. */
export const MOST = 1000000

/** What is wrong with a view, or null. A reason that is no longer needed is told as well, so that the list stays short. */
export function tooMany(view, triangles, named, tier = '') {
  const own = Object.hasOwn(named, view) ? named[view] : null; const most = own ? Math.max(own.most ?? MOST, tier === 'high' ? (own.high ?? 0) : 0) : MOST
  if (own && (!own.why || !((own.most ?? own.high) > MOST) || (own.high !== undefined && !(own.high > (own.most ?? MOST))))) return `${view}: heavy.json names it without a reason or a number`
  if (triangles <= most) return null
  return `${view}: ${triangles} triangles in one picture, ${most > MOST ? `more than the ${most} that heavy.json allows it` : `more than ${MOST}, and no reason is named${own ? ' but for High' : ''}`}`
}
