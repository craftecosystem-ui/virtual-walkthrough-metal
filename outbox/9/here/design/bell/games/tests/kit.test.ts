import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import stations from '../src/metal/games/stations.en.json'
import en from '../src/metal/games/games.en.json'
import { act, fromKey, fromPad, fromPoint, REST, type Hold } from '../src/metal/games/kit/hands'
import { FROM } from '../src/metal/games/steel/rules'
import { STROKES, TONES } from '../src/metal/games/tune/rules'

const h: Hold = { x: 0.5, y: 0.5, down: false, tool: 0 }, step = [0.1, 0.1] as const
test('finger, key and controller do the same thing', () => {
  const key = act(act(h, fromKey('ArrowRight', true)!, 2, step), fromKey('Space', true)!, 2, step); assert.deepEqual(key, { x: 0.6, y: 0.5, down: true, tool: 0 })
  const point = act(act(h, fromPoint(160, 50, { left: 100, top: 0, width: 100, height: 100 }), 2, step), { k: 'down' }, 2, step); assert.deepEqual(point, key)
  let pad = h; for (const a of fromPad(REST, { ...REST, trigger: true }, { x: 0.6, y: 0.5 }, 0.01)) pad = act(pad, a, 2, step); assert.deepEqual(pad, key)
})
test('the grip leaves at any moment and lets go first; a tool is never changed while it works', () => {
  const held = { ...REST, trigger: true }, out = fromPad(held, { ...held, squeeze: true }, { x: 0, y: 0 }, 0.01); assert.deepEqual(out, [{ k: 'up' }, { k: 'leave' }]); assert.equal(act({ ...h, down: true }, { k: 'pick', by: -1 }, 2, step).down, false); assert.equal(act(h, { k: 'pick', by: -1 }, 2, step).tool, 1)
})
test('broken case: keys that mean nothing here do nothing, and the aim stays on the picture', () => { assert.equal(fromKey('KeyZ', true), null); assert.equal(fromKey('ArrowUp', false), null); assert.equal(fromKey('Escape', true), null); let k = h; for (let i = 0; i < 20; i++) k = act(k, { k: 'nudge', x: 1, y: 0 }, 2, step); assert.equal(k.x, 1) })

const root = new URL('../src/metal/games/', import.meta.url), code = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f)).map((f) => readFileSync(new URL(f.replaceAll('\\', '/'), root), 'utf8')).join('\n')
const used = (src: string) => new Set([...src.matchAll(/'((?:tool|rest|sound|tune|steel)\.[a-z.]+|again|ask|source|keys|done|back|save)'/g)].map((m) => m[1]))
const made = [...STROKES.flatMap((k) => [`tune.stroke.${k}`, `tune.stroke.${k}.does`, `tune.hint.${k}`]), ...TONES.map((k) => `tune.tone.${k}`), ...Object.keys(FROM).map((k) => `steel.colour.${k}`), ...['flame', 'stick'].flatMap((k) => [`steel.tool.${k}`, `steel.tool.${k}.does`]), 'tune.much.full', 'tune.much.thin', ...['small', 'middle', 'large'].map((k) => `steel.size.${k}`)]
test('every text that is asked for exists, and every text is asked for', () => {
  const asked = new Set([...used(code), ...made]); for (const k of asked) assert.ok(k in en, `missing: ${k}`); assert.deepEqual(Object.keys(en).filter((k) => !asked.has(k)), [])
  assert.ok(!('tune.nothing' in en) && used("say('tune.nothing')").has('tune.nothing'), 'a text that is missing would be found')
})
test('eight places, each with a name and a line; no text is empty', () => { assert.equal(Object.keys(stations).length, 8); for (const s of Object.values(stations)) assert.ok(s.name && s.line); for (const t of Object.values(en)) assert.ok(t.trim()) })
