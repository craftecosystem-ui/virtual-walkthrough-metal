import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import type { Facts } from '../../src/metal/i18n/labels'
import type { Piece } from '../../src/metal/world/collection'
import { mayPlay, playable } from '../../src/metal/world/play'

const free = { sacred: false, weapon: false, grave: false }, json = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8')), pieces: Piece[] = json('src/metal/world/collection.json'), facts: Record<string, Facts> = json('src/metal/i18n/labels/facts.json')
test('a work that is told to be none of these may appear in a game', () => assert.ok(mayPlay({}, free)))
test('sacred works, arms, things from graves and marked works never appear in a game', () => {
  assert.ok(!mayPlay({ sacred: true }, free)); for (const k of ['sacred', 'weapon', 'grave']) assert.ok(!mayPlay({}, { ...free, [k]: true }), k); assert.ok(!mayPlay({}, { ...free, game: false }))
})
test('what is not told counts as no', () => {
  assert.ok(!mayPlay({}, null)); for (const k of ['sacred', 'weapon', 'grave'] as const) { const f: Partial<typeof free> = { ...free }; delete f[k]; assert.ok(!mayPlay({}, f), k) }
})
test('no sacred work of the collection may play, whatever its facts say', () => {
  const sacred = pieces.filter((p) => p.sacred)
  assert.ok(sacred.length > 30); for (const p of sacred) { assert.ok(!mayPlay(p, facts[p.id]), p.id); assert.ok(!mayPlay(p, { ...facts[p.id], ...free }), p.id) }
})
test('every work carries what is known of it: sacred in its entry is sacred in its facts, and the marks are there', () => {
  assert.deepEqual(pieces.filter((p) => !facts[p.id] || (p.sacred && facts[p.id].sacred !== true) || !['sacred', 'weapon', 'grave'].some((k) => k in facts[p.id])).map((p) => p.id), [])
  for (const id of ['f8914000', '05ba93c6', '0fc3feb7', '80f66f2d', '58b2ee67']) assert.equal(facts[id].weapon, true, id); for (const id of ['d9b3c2dd', 'a61a3ecc']) assert.equal(facts[id].grave, true, id)
})
test('of the collection, a game is offered nothing that is marked', () => {
  const l = playable(pieces, (id) => facts[id]); for (const p of l) { const f = facts[p.id]; assert.ok(!p.sacred && !f.sacred && !f.weapon && !f.grave && f.game !== false, p.id) }
})
/** The files of the games: what lies in a folder or under a name of games, and the panel that a station of the kind "game" opens, with all they bring in from the museum. */
function gameFiles(root = 'src/metal') {
  const all = fs.readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f)).map((f) => path.posix.join(root, f.replaceAll('\\', '/'))), first = all.filter((f) => /(^|\/)games?(\/|[.-]|[A-Z])/i.test(f.slice(root.length)))
  const panel = /^\s*game: .*import\([^'"]*['"]([^'"]+)['"]/m.exec(fs.readFileSync(`${root}/ui/StationPanel.tsx`, 'utf8'))?.[1]; if (panel) { const at = path.posix.join(root, 'ui', panel); first.push(...all.filter((f) => f.replace(/(\/index)?\.tsx?$/, '') === at)); assert.ok(first.length, 'the panel of the games is not found') }
  return [...new Set(first)]
}
const straight = (source: string) => /from ['"][^'"]*\/collection(\.json)?['"]|import\(['"][^'"]*\/collection(\.json)?['"]\)/.test(source) && !/\bplayable\(/.test(source)
test('no game takes its works from the collection itself', () => {
  assert.deepEqual(gameFiles().filter((f) => straight(fs.readFileSync(f, 'utf8'))), [])
  assert.ok(straight("import { PIECES } from '../world/collection'\nconst cards = PIECES")); assert.ok(!straight("import { PIECES } from '../world/collection'\nimport { playable } from '../world/play'\nconst cards = playable(PIECES, facts)"))
})
test('the import hands on what decides it', () => assert.match(fs.readFileSync('scripts/words/labels.mjs', 'utf8'), /\['sacred', 'weapon', 'grave'\]/))
test('nothing that is called a weapon is offered to a game, even if its marks were forgotten', () => {
  const arms = /\b(swords?|daggers?|mace|axes?|helmets?|armou?r|spears?|shields?|guns?|takuba|arrowheads?|cannons?)\b/i, l = playable(pieces, (id) => facts[id]); assert.ok(l.length > 60 && l.length < pieces.length); assert.deepEqual(l.filter((p) => arms.test(p.title)).map((p) => p.title), [])
})
