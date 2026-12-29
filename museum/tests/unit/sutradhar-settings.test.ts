/**
 * What curators can set in Sutradhar (src/metal/sutradhar/settings.ts). Pins that every setting is really read, that with nothing
 * set the museum is as it was made, that nothing wrong gets in, and that no module reads one before it is there.
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { EYE } from '../../src/metal/world/plan'
import path from 'node:path'
import { afterEach, it } from 'node:test'
import * as THREE from 'three'
import { cleanRows, held, hold, LINES, ONLY, REACH, setting, settingIn, SETTINGS, settingsTurn, stand, touched, wrong } from '../../src/metal/sutradhar/settings'
import { finished, finishOf, graded, KEY_LIGHT, ofGrade, RoomLight, skied, warmer } from '../../src/metal/sutradhar/light'
import { TWEAKED, tweak } from '../../src/metal/sutradhar/tweak'
import { FS as SKY_FS } from '../../src/metal/engine/sky'
import { STOPS } from '../../src/metal/tour/stops'
import { WORK_FS } from '../../src/metal/engine/metal'
import { FILM } from '../../src/metal/engine/post'

/** Groups with a line for every text there is. */
const TEXTS = ['words', 'front']
const root = path.resolve(import.meta.dirname, '../..')
const groups = Object.entries(SETTINGS) as unknown as [keyof typeof SETTINGS, { fields: Record<string, { built: unknown; kind: string }> }][]
const files = (d: string): string[] => fs.readdirSync(path.join(root, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${d}/${e.name}`) : /\.tsx?$/.test(e.name) ? [`${d}/${e.name}`] : []))
const code = new Map([...files('src'), ...files('app')].map((f) => [f, fs.readFileSync(path.join(root, f), 'utf8')]))
const row = (key: string, json: unknown, scope = 'museum') => ({ scope, key, json })
afterEach(() => { hold(undefined); stand({ room: undefined, lang: undefined, quality: undefined }) })

it('is read by Sutradhar alone, without the engine, a page or a package', () => {
  const seen = new Set<string>(), next = ['src/metal/sutradhar/settings.ts']
  while (next.length) {
    const f = next.pop()!; if (seen.has(f)) continue; seen.add(f); if (f.endsWith('.json')) continue
    for (const m of fs.readFileSync(f, 'utf8').matchAll(/^(?:import|export)(?! type)[^'\n]*from '([^']+)'/gm)) { assert.ok(m[1].startsWith('.'), `${f} takes ${m[1]}`); const at = path.posix.join(path.posix.dirname(f), m[1]); next.push(/\.json$/.test(at) ? at : fs.existsSync(`${at}.ts`) ? `${at}.ts` : `${at}/index.ts`) }
  }
  assert.equal(SETTINGS.walking.fields.eyes.built, EYE, 'the height of the eyes in the plan')
  assert.ok(![...seen].some((f) => /\/engine\//.test(f)), [...seen].join(', '))
})

it('reads every setting it offers, and for every place it says', () => {
  const all = [...code].filter(([f]) => !/sutradhar\/(settings|lines)\.ts$/.test(f)).map(([, s]) => s).join('\n')
  // the texts are read by their names, each like the next (relaid in i18n/core.ts)
  for (const [g, { fields }] of groups) if (!TEXTS.includes(g)) for (const f of Object.keys(fields)) {
    // a line for each stop of the short tour is read by the name of the stop (sutradhar/shown.ts)
    const own = /^(stay|voice)\.(\w+)$/.exec(f); if (g === 'walks' && own) { assert.ok(STOPS.some((s) => s.id === own[2]), f); assert.ok(all.includes(`line(\`${own[1]}.`), f); continue }
    const read = new RegExp(`\\b(setting\\(|settingIn\\(\\w+, )'${g}', '${f}'`).test(all)
    assert.ok(read, `nothing reads ${g}.${f}`)
  }
  for (const k of [...Object.keys(REACH), ...ONLY]) assert.ok(LINES.has(k), k)
})

it('is the museum as it was made when nothing is set', () => {
  assert.equal(touched(), false)
  for (const [g, { fields }] of groups) for (const [f, x] of Object.entries(fields)) {
    if (!TEXTS.includes(g)) assert.equal(setting(g, f as never), x.built)
    assert.equal(wrong(x as never, x.built), null, `${g}.${f}: what was made is not allowed`)
  }
  // the very same objects and texts, not equal ones
  const level = { dpr: 2, samples: 4 }, common = { value: 2 }; assert.equal(ofGrade(level, 'high'), level)
  assert.equal(graded(FILM, 'high'), FILM); assert.equal(skied(SKY_FS), SKY_FS); assert.equal(new RoomLight().expo('copper', common), common)
})

it('takes only what it can use, one value for each line', () => {
  assert.equal(cleanRows(undefined), undefined)
  const none = [row('walking', { speed: 2 }), row('walking.speed', 9), row('walking.run', '2'), row('walking.eyes', NaN), row('walking.click', 0), row('nothing.a', 1), row('toString', 1), row('rooms.light', null), row('walking.speed', 2, 'room:copper'), row('home.tips', ['1', '1']), row('walking.speed', 2, 'museum;hour:day')]
  assert.equal(cleanRows(none), undefined)
  const good = [row('walking.speed', 2), row('walking.speed', 1.5, 'exhibition:e'), row('works.lampStrength', 0, 'work:sculptures/a'), row('home.tips', ['3', '1']), row('quality.glow', 2, 'museum;quality:medium')]
  assert.deepEqual(cleanRows([...none, ...good]), good)
})

it('finds the nearest value as Sutradhar does', async () => {
  const { nearest, nearness } = await import('../../src/metal/sutradhar/reach')
  const cases = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'reach.cases.json'), 'utf8')) as { at: object; nearness: [string, number][]; nearest: { why: string; rows: [string, string, unknown][]; gives: unknown }[] }
  for (const [scope, n] of cases.nearness) assert.equal(nearness(scope, cases.at), n, scope)
  for (const c of cases.nearest) assert.deepEqual(nearest(c.rows.map(([scope, key, json]) => ({ scope, key, json })), 'k', cases.at)?.json ?? null, c.gives, c.why)
})

it('lights one room and its works, and leaves the next as it was', () => {
  hold([row('rooms.light', 0.5, 'room:copper'), row('rooms.lamps', 2, 'room:copper'), row('works.lamp', false, 'work:sculptures/a'), row('works.lampStrength', 1.5, 'work:sculptures/b'), row('rooms.colour', 1, 'room:iron')])
  const l = new RoomLight(), common = { value: 4 }, copper = l.expo('copper', common), iron = l.expo('iron', common), wb = new THREE.Vector3(1, 1, 1), work = (id: string, zone: string) => ({ piece: { id }, slot: { zone }, uniforms: { uKey: { value: new THREE.Vector3(...KEY_LIGHT) }, uRim: { value: new THREE.Vector3() } } }), works = [work('a', 'copper'), work('b', 'copper'), work('c', 'iron')]
  stand({ room: 'copper' }); l.frame(4, 'copper', wb, works, (id) => id, 0)
  assert.deepEqual([copper.value, iron.value, common.value], [2, 4, 4]); assert.notEqual(copper, common); assert.deepEqual(wb.toArray(), [1, 1, 1])
  assert.deepEqual(works.map((w) => +(w.uniforms.uKey.value.x / KEY_LIGHT[0]).toFixed(6)), [0, 3, 1])
  stand({ room: 'iron' }); l.frame(4, 'iron', wb, works, (id) => id, 0.016); assert.ok(wb.x > 1 && wb.x < 1.02, 'it comes on softly'); for (let i = 0; i < 400; i++) l.frame(4, 'iron', wb, works, (id) => id, 0.05); assert.deepEqual(wb.toArray(), warmer(1))
})

it('keeps a warmer light as bright as it was', () => {
  for (const k of [-1, -0.3, 0, 0.5, 1]) { const [r, g, b] = warmer(k); assert.ok(Math.abs(0.3 * r + 0.55 * g + 0.15 * b - 1) < 1e-9); assert.ok(k ? Math.sign(r - b) === Math.sign(k) : r === b) }
})

it('gives one work another surface and leaves the program of all others alone', () => {
  assert.equal(finishOf('a'), null); hold([row('works.finish', 2, 'work:sculptures/a'), row('works.tint', '#ffffff', 'work:sculptures/a')])
  assert.deepEqual(finishOf('a')!.toArray(), [1, 1, 1, 0.5]); assert.equal(finishOf('b'), null)
  const own = finished(WORK_FS); for (const t of ['uniform vec4 uFinish;', 'm.g*uFinish.w', 'base*=uFinish.rgb;']) assert.ok(own.includes(t), t)
})

it('puts sky and contrast into the programs only when they are set', () => {
  hold([row('sky.sun', 0.5), row('sky.sunset', 0), row('sky.clouds', 0.6), row('sky.wind', 3), row('quality.grade', 1.1)])
  const sky = skied(SKY_FS); for (const t of ['mix(1.,0.5000,pow(a,64.))', 'mix(1.,0.0000,(1.-uHours.x)*skySide(d)', 'uTime*0.006000', 'float v=skyCloud(', '\no=give(c);}']) assert.ok(sky.includes(t), t)
  // what is put in keeps the brackets even, so that the program still ends where it ended
  const depth = (t: string) => [...t].reduce((n, c) => n + +(c === '{') - +(c === '}'), 0) * 1000 + [...t].reduce((n, c) => n + +(c === '(') - +(c === ')'), 0)
  assert.equal(depth(SKY_FS), 0); assert.equal(depth(sky), 0); assert.equal(depth(graded(FILM, 'high')), 0); assert.match(graded(FILM, 'high'), /1\.1000/)
  assert.throws(() => tweak('nothing', TWEAKED.sun, 1))
})

it('asks again only when the visitor comes to another place, and only when something is set', () => {
  const t = settingsTurn(); stand({ room: 'a' }); assert.equal(settingsTurn(), t)
  hold([row('rooms.echo', 0.5, 'room:b')]); const b = settingsTurn(); stand({ room: 'a' }); assert.equal(settingsTurn(), b); stand({ room: 'b' }); assert.notEqual(settingsTurn(), b); assert.equal(setting('rooms', 'echo'), 0.5)
})

it('takes a text without a language for the English one, and the notice for everybody', () => {
  hold([row('rooms.name', 'New', 'room:a'), row('rooms.name', 'नया', 'room:a;lang:hi'), row('words.bar.works', 'Things'), row('home.news', 'Closed'), row('walks.firstName', 'Short walk')])
  const name = (lang: string) => setting('rooms', 'name', { room: 'a', lang })
  assert.deepEqual([name('en'), name('hi'), name('ta')], ['New', 'नया', ''])
  assert.deepEqual(['en', 'ta'].map((lang) => settingIn(held(), 'words', 'bar.works', { lang })), ['Things', ''])
  assert.deepEqual([setting('home', 'news', { lang: 'ta' }), setting('walks', 'firstName', { lang: 'ta' })], ['Closed', 'Short walk'])
})
