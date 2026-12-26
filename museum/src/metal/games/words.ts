/** The words of the games. They travel with the games and not with the museum's page. English first; a language that has none of its own yet, or lacks a line, shows the English one.
 *  To add a language: a file beside this one, `words.<language>.ts`, with `export const words: Partial<GameWords> = { … }`, and a line in OTHERS. */
import { useEffect, useState } from 'react'
import { useT, type Lang } from '../i18n'
import { fill, type Vars } from '../i18n/core'

export const GAME_WORDS = {
  'game.tools': 'Tools',
  'game.paused': 'Paused',
  'game.resting': 'Resting',
  'game.untimed': 'Nothing here is timed. The iron waits just as it is.',
  'game.on': 'Carry on',
  'game.stopped': 'The picture stopped',
  'game.stopped.text': 'This browser let go of the 3D drawing. It usually comes back at once.',
  'game.retry': 'Try again',
  'game.save': 'Save picture',
  'game.source': 'Source',
  'strike.canvas': 'A smithy: a coal hearth, an anvil and a bar of iron. In the fire, hold Space to blow. At the anvil, the left and right arrow keys choose the place, Space strikes, T turns the bar. Enter carries the iron between fire and anvil. N goes to the next step.',
  'strike.count': 'Step {n} of {all}',
  'strike.draw': 'Draw it out to a point',
  'strike.bend': 'Bend the hook',
  'strike.flatten': 'Flatten the other end',
  'strike.punch': 'Punch a hole',
  'strike.cool': 'Cool it',
  'strike.hang': 'Hang it up',
  'strike.how.fire': 'Hold to blow the fire. When the iron glows bright yellow, take it to the anvil.',
  'strike.how.draw': 'Tap the bar where the hammer should fall. Start at the end and work back. Turn it often, or it grows flat.',
  'strike.how.bend': 'The bar lies over the horn. Strike the free end down, a little further along each time.',
  'strike.how.flatten': 'Now the other end. Strike it broad and even, so that it will lie flat on a wall.',
  'strike.how.punch': 'Choose the place, then drive the punch through the plate into the round hole of the anvil.',
  'strike.how.cool': 'Into the tub with it.',
  'strike.how.hang': 'One nail, and it is on the wall.',
  'strike.blow': 'Hold to blow',
  'strike.out': 'To the anvil',
  'strike.back': 'Into the fire',
  'strike.hit': 'Strike',
  'strike.turn': 'Quarter turn',
  'strike.next': 'Next step',
  'strike.again': 'Make another',
  'strike.black': 'Black: still too cold',
  'strike.dull': 'Dull red: too cold',
  'strike.red': 'Red: stiff',
  'strike.orange': 'Orange: it gives way',
  'strike.yellow': 'Bright yellow: ready',
  'strike.white': 'White: take care, it can burn',
  'strike.said.good': 'It gives way.',
  'strike.said.stiff': 'It is getting stiff.',
  'strike.said.cold': 'It rings and hardly moves. Back into the fire.',
  'strike.said.thin': 'Thin enough here. Try another place.',
  'strike.said.done': 'Done. The next step waits.',
  'strike.said.burning': 'It throws sparks: the iron is burning. Take it out.',
  'strike.enough': 'Good enough. Go on, or make it finer.',
  'strike.ease': 'The iron keeps its heat longer',
  'strike.tally': 'Heats: {heats}. Blows: {blows}.',
  'strike.end': 'Your hook',
  'strike.end.holds': 'It holds the lantern.',
  'strike.end.slips': 'It is too open to hold a lantern.',
  'strike.best': 'Your best so far: {n} of 100.',
  'strike.marks': '{n} of 100',
  'find.point.fine': 'The point is fine.',
  'find.point.blunt': 'The point stayed blunt: more blows at the very end.',
  'find.point.flat': 'The point is flat like a blade: it wanted more turning.',
  'find.point.burnt': 'The end was burnt in too hot a fire.',
  'find.curve.round': 'The curve is round.',
  'find.curve.kink': 'The curve has a corner where many blows fell in one place.',
  'find.curve.open': 'The curve is still open.',
  'find.curve.shut': 'The curve is nearly shut.',
  'find.plate.broad': 'The plate is broad and even.',
  'find.plate.narrow': 'The plate is narrow.',
  'find.plate.uneven': 'The plate is thick in one place and thin in another.',
  'find.hole.middle': 'The hole sits well.',
  'find.hole.edge': 'The hole sits near the edge.',
  'find.heats.few': 'Few heats, little scale.',
  'find.heats.many': 'Many heats: each one left more scale on it.',
  'find.cold.none': 'No blow fell on cold iron.',
  'find.cold.some': 'Some blows fell on cold iron and did nothing.',
  'fact.fire': 'As iron grows hotter it glows red, then orange, yellow and white. Bright yellow-orange is the heat for most forging. The smith rules the fire with air.',
  'fact.draw': 'Forging takes nothing away. What the hammer makes thinner grows longer. Smiths call it drawing out.',
  'fact.bend': 'Hot iron bends almost like copper. The round horn of the anvil is there mostly for bending.',
  'fact.flatten': 'Every mark on the face of an anvil goes over into the work. So smiths keep the face smooth and clean.',
  'fact.punch': 'A punch mostly pushes the iron aside instead of cutting it out as a drill does. The round hole in the anvil, the pritchel hole, lets the punch come through.',
  'fact.cool': 'Plain wrought iron holds too little carbon to grow hard in water. The bath only makes it cool enough to hold.',
  'fact.hang': 'The black skin on the hook is fire scale. It gave the blacksmith the first half of the name.',
} as const
export type GameKey = keyof typeof GAME_WORDS
export type GameWords = Record<GameKey, string>
/** The languages that have words of their own. */
export const OTHERS: Partial<Record<Lang, () => Promise<{ words: Partial<GameWords> }>>> = {}
export type Say = ((k: GameKey, vars?: Vars) => string) & { lang: Lang }
export const sayIn = (lang: Lang, own: Partial<GameWords> | null): Say => Object.assign((k: GameKey, vars?: Vars) => (own?.[k] ? fill(own[k], vars, lang) : fill(GAME_WORDS[k], vars, 'en')), { lang: own ? lang : ('en' as Lang) })
export function useWords() {
  const w = useT(), [own, set] = useState<{ lang: Lang; words: Partial<GameWords> } | null>(null)
  useEffect(() => { let on = true; const get = OTHERS[w.lang]; if (get) get().then((m) => { if (on) set({ lang: w.lang, words: m.words }) }, () => {}); return () => { on = false } }, [w.lang])
  return { w, g: sayIn(w.lang, own?.lang === w.lang ? own.words : null) }
}
