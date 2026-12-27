/** How many triangles one view may draw in all, the floor's mirror counted with it, unless heavy.json names the view and its reason: { "<room>-<view>": { "most": 1400000, "why": "..." } }. */
export const MOST = 1000000

/** What is wrong with a view, or null. A reason that is no longer needed is told as well, so that the list stays short. */
export function tooMany(view, triangles, named) {
  const own = Object.hasOwn(named, view) ? named[view] : null; if (own && (!own.why || !(own.most > MOST))) return `${view}: heavy.json names it without a reason or a number`
  if (triangles <= (own?.most ?? MOST)) return null
  return `${view}: ${triangles} triangles in one picture, ${own ? `more than the ${own.most} that heavy.json allows it` : `more than ${MOST}, and no reason is named`}`
}
