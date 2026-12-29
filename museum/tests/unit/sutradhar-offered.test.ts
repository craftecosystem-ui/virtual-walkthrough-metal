/**
 * What the curators can leave out, put in another order or add (Sutradhar): the lists they choose from are the museum's own, what is
 * left out cannot be reached, and with nothing set every list is the very one the museum was made with.
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { afterEach, it } from 'node:test'
import { FEATURE_GROUPS, ROOM_GROUPS } from '../../app/landing/cards'
import { ENGLISH_PAGE, relaid as pageRelaid, SAID } from '../../app/landing/words'
import { ENGLISH, langsOffered, LANGS, relaid } from '../../src/metal/i18n/core'
import { LANGUAGES } from '../../src/metal/i18n/languages'
import { ALL, fitting, offerOf } from '../../src/metal/market/offer'
import { CATEGORIES, FINISHES, KINDS, STONES, TALL } from '../../src/metal/market/types'
import { hold, setting, SETTINGS, stand } from '../../src/metal/sutradhar/settings'
import { bazaarAsks, bazaarOpen, frontWords, homeFor, roomsFor, stationsFor, worksFor } from '../../src/metal/sutradhar/pages'
import { arriveAt, closed, inOpenRooms, inOrder, offered, onDays, roomsShown, stationsShown } from '../../src/metal/sutradhar/shown'
import { placesFor, recordingAt, STOPS, stopsOf, wordsAt } from '../../src/metal/tour/stops'
import { SEALS, sealsShown, stamp } from '../../src/metal/ui/passport'
import { walksOffered } from '../../src/metal/tour/walks'
import { tongue } from '../../src/metal/i18n/core'
import { arrival } from '../../src/metal/world/before'
import { PIECES } from '../../src/metal/world/collection'
import { FRAMES } from '../../src/metal/world/frames'
import { MOMENTS } from '../../src/metal/world/moments'
import { EVERY_STATION, SEES, STATIONS, ZONES } from '../../src/metal/world/plan'

const row = (key: string, json: unknown, scope = 'museum') => ({ scope, key, json })
const options = (g: keyof typeof SETTINGS, f: string) => ((SETTINGS[g].fields as unknown as Record<string, { options: [string, string][] }>)[f].options.map(([id]) => id))
/** Joined, but its floor is not open yet. */
const SHUT = new Set(EVERY_STATION.filter((s) => !STATIONS.includes(s)).map((s) => s.id))
const ids = (l: readonly { id: string }[]) => l.map((x) => x.id)
afterEach(() => { hold(undefined); stand({ room: undefined, lang: undefined, quality: undefined, exhibition: undefined }) })

it('offers what the museum has, by its own names', () => {
  const same = (a: readonly string[], b: readonly string[], what: string) => assert.deepEqual([...a].sort(), [...b].sort(), what)
  same(options('games', 'stamps').filter((k) => !SHUT.has(k)), ids(SEALS), 'seals'); same(options('games', 'stamps').filter((k) => EVERY_STATION.some((s) => s.id === k)), ids(EVERY_STATION.filter((s) => !s.waits)), 'places to play'); same(options('walks', 'moments'), ids(MOMENTS), 'moments'); same(options('walks', 'photoPlaces'), ids(FRAMES), 'views'); same(options('rooms', 'order'), ids(ZONES), 'rooms'); same(options('languages', 'list'), ids(LANGUAGES), 'languages')
  same(options('home', 'tips'), [...fs.readFileSync('src/metal/ui/Threshold.tsx', 'utf8').match(/const TIPS = (.*)/)![1].matchAll(/'(\w+)'/g)].map((m) => m[1]), 'tips')
  same(options('bazaar', 'categories'), ids(CATEGORIES), 'goods'); same(options('bazaar', 'orders'), ids(KINDS), 'orders'); same(options('bazaar', 'stones'), ids(STONES), 'materials'); same(options('bazaar', 'finishes'), ids(FINISHES), 'surfaces')
  same(options('home', 'cards'), ROOM_GROUPS.flat().map((r) => r.room), 'cards of rooms'); same(options('home', 'features'), ids(FEATURE_GROUPS.flat()), 'cards of features')
  const panel = fs.readFileSync('src/metal/ui/Panel.tsx', 'utf8'), from = panel.indexOf('export const ENTRIES'), entries = [...panel.slice(from, panel.indexOf('\n]', from)).matchAll(/^ {2}\{ id: '(\w+)'/gm)].map((m) => m[1])
  // light and lamp are offered once the hours are open (sky/sun.ts)
  same(options('map', 'menu'), entries.filter((e) => !['tour', 'staff', 'help', 'light', 'lamp'].includes(e)), 'entries of the panel')
})
it('is the very same museum while nothing is set', () => {
  assert.equal(stationsShown(), STATIONS); assert.equal(sealsShown(), SEALS); assert.equal(onDays(PIECES), PIECES); assert.equal(inOrder(PIECES), PIECES); assert.equal(inOpenRooms(PIECES), PIECES); assert.equal(worksFor(PIECES, []), PIECES); assert.equal(stationsFor(STATIONS, []), STATIONS)
  assert.deepEqual(roomsShown(), ZONES); assert.deepEqual(roomsFor([]), ZONES); for (const z of ZONES) { assert.equal(closed(z.id), false); assert.deepEqual(arriveAt(z.id), arrival(z.id)) }
  assert.deepEqual(walksOffered('en'), []); assert.equal(relaid(ENGLISH, [], 'en'), ENGLISH); assert.equal(langsOffered([]), LANGS)
  { const { number, own, rooms, features, ...home } = homeFor([], 'en', ROOM_GROUPS, FEATURE_GROUPS); assert.deepEqual(home, { news: null, picture: '', film: true, parts: ['kicker', 'text', 'go', 'facts'], sections: ['about', 'spaces', 'experience', 'visit', 'access', 'partners', 'closing'], watch: true, walk: true, bazaar: true }); assert.deepEqual([rooms.map((g) => g.of), features.map((g) => g.of), own('copper'), number('access')], [ROOM_GROUPS, FEATURE_GROUPS, '', 5]) } assert.ok(bazaarOpen([]) && bazaarAsks([]))
  assert.deepEqual(offerOf({ categories: [], orders: [], stones: [], finishes: [], tallest: setting('bazaar', 'tallest'), promise: '', asks: true }), ALL); assert.equal(ALL.tallest, TALL.max)
})
it('closes a room with all that is in it, and what lies behind it', () => {
  hold([row('rooms.closed', ['lamps', 'copper']), row('rooms.order', ['iron', 'gong'])])
  assert.deepEqual(['lamps', 'images', 'steps', 'dancer', 'copper', 'iron'].map(closed), [true, true, true, true, true, false])
  assert.deepEqual(ids(roomsShown()).slice(0, 2), ['iron', 'gong']); assert.equal(roomsShown().length, ZONES.length - 5)
  assert.ok(inOpenRooms(PIECES).length < PIECES.length); assert.equal(stamp('copper'), false); assert.ok(placesFor(PIECES).every((p) => !closed(p.zone)))
})
it('leaves a way to every room that stays open, whichever one is closed', () => {
  for (const one of options('rooms', 'closed')) {
    hold([row('rooms.closed', [one])]); const seen = new Set(['link']), next = ['link']
    while (next.length) for (const z of SEES[next.pop() as keyof typeof SEES]) if (!seen.has(z) && !closed(z)) { seen.add(z); next.push(z) }
    for (const z of roomsShown()) assert.ok(seen.has(z.id), `${z.id} cannot be reached with ${one} closed`)
  }
})
it('lets one arrive only where one can stand', () => {
  const [x, z, yaw, , floor] = arrival('round')
  hold([row('rooms.arrive', [x + 0.2, floor, z], 'room:round'), row('rooms.turn', 90, 'room:round'), row('rooms.arrive', [999, 0, 999], 'room:iron')])
  const p = arriveAt('round'); assert.equal(p[0], x + 0.2); assert.equal(p[2], yaw + 90); assert.deepEqual(arriveAt('iron').slice(0, 3), arrival('iron').slice(0, 3))
})
it('shows works on their days and in the order that is set', () => {
  const [a, b, c] = PIECES, rows = [row('works.from', '2027-02-01', `work:sculptures/${a.id}`), row('works.until', '2027-01-31', `work:sculptures/${b.id}`), row('works.order', -5, `work:sculptures/${c.id}`)]
  const on = (day: string) => new Set(ids(onDays(PIECES, rows, day)))
  assert.deepEqual([on('2027-01-31').has(a.id), on('2027-01-31').has(b.id), on('2027-02-01').has(a.id), on('2027-02-01').has(b.id)], [false, true, true, false])
  assert.equal(inOrder(PIECES, rows)[0].id, c.id)
})
it('makes a walk of the curators from rooms, stops and works, and tells of each', () => {
  const work = PIECES.find((p) => !p.held)!, w = tongue('en', ENGLISH)
  hold([row('walks.first', ['iron', 'ride', work.id, 'no-such']), row('walks.second', ['iron']), row('walks.firstName', 'A short way'), row('rooms.spoken', '/media/iron.mp3', 'room:iron')])
  const [walk, ...more] = walksOffered('en'); assert.equal(more.length, 0); assert.equal(walk.name, 'A short way')
  const stops = stopsOf(walk.lines, PIECES, []), places = placesFor(PIECES, stops); assert.deepEqual(ids(stops), ['iron', 'ride', work.id]); assert.equal(stops[1], STOPS.find((s) => s.id === 'ride'))
  assert.equal(wordsAt(places[0], w).text, w.room('iron').about); assert.equal(wordsAt(places[2], w, PIECES).title, work.title); assert.equal(recordingAt(places[0], 'en'), '/media/iron.mp3'); assert.equal(recordingAt(places[1], 'en'), '')
})
it('has no button, key or seal for what is not offered', () => {
  hold([row('walks.on', false), row('walks.film', false), row('visitors.photo', false), row('visitors.comments', false), row('games.passport', false)])
  for (const e of ['guide', 'film', 'photo', 'book', 'passport']) assert.equal(offered(e), false, e); assert.ok(offered('works') && offered('todo')); assert.equal(stamp('iron'), false)
  assert.equal(homeFor([row('walks.on', false)], 'en', [], []).walk, false); assert.deepEqual(homeFor([row('home.sections', ['facts', 'text'])], 'en', [], []).parts, ['facts', 'text']); assert.equal(bazaarAsks([row('bazaar.on', false)]), false)
})
it('leaves parts, cards and buttons of the home page out, or puts them in another order', () => {
  const rows = [row('walks.film', false), row('games.passport', false), row('bazaar.on', false), row('home.cards', ['gold', 'outside']), row('home.page', ['visit', 'about']), row('home.features', ['photo', 'film', 'bell'])], home = homeFor(rows, 'en', ROOM_GROUPS, FEATURE_GROUPS)
  assert.deepEqual(home.rooms.map((g) => [g.key, g.of.map((r) => r.room)]), [[null, ['gold', 'outside']]]); assert.deepEqual(home.features.map((g) => ids(g.of)), [['photo', 'bell']])
  assert.deepEqual([home.sections, home.watch, home.bazaar, home.number('about')], [['visit', 'about'], false, false, 2]); assert.ok(!ids(homeFor(rows.slice(1, 2), 'en', [], FEATURE_GROUPS).features.flatMap((g) => g.of)).includes('passport'))
  for (const on of [true, false]) assert.equal(ids(homeFor([row('sound.echo', on)], 'en', [], FEATURE_GROUPS).features.flatMap((g) => g.of)).includes('echo'), on, 'without the button in the gong no card promises it')
  assert.deepEqual([homeFor([row('home.picture', '/media/a.webp')], 'en', [], []).film, homeFor([row('home.film', false)], 'en', [], []).film], [false, false])
  const bell = [ROOM_GROUPS[1].slice(0, 1)]; assert.deepEqual(homeFor([], 'en', bell, []).rooms.map((g) => g.key), [0]); assert.deepEqual(homeFor([row('home.cards', ['gold'])], 'en', bell, []).rooms, [], 'a room that is not open has no card')
})
it('puts up a notice from its first day to its last', () => {
  const rows = [row('home.news', 'Open till ten'), row('home.newsFrom', '2027-01-10'), row('home.newsUntil', '2027-01-12')], on = (d: string) => !!homeFor(rows, 'en', [], [], d).news
  assert.deepEqual(['2027-01-09', '2027-01-10', '2027-01-12', '2027-01-13'].map(on), [false, true, true, false])
})
it('lays the curators’ words over the museum’s and leaves the rest', () => {
  const now = relaid(ENGLISH, [row('words.door.enter', 'Come in', 'museum;lang:en'), row('rooms.name', 'Iron', 'room:iron')], 'en')
  assert.equal(now.text['door.enter'], 'Come in'); assert.equal(now.text['walk.title'], ENGLISH.text['walk.title']); assert.equal(now.rooms.iron!.name, 'Iron'); assert.equal(now.rooms.iron!.line, ENGLISH.rooms.iron.line)
})
it('lays the curators’ words over the home page and leaves the rest', () => {
  const rows = [row('front.about.title', 'Another title', 'museum;lang:en'), row('front.picture.copper', '/media/a.webp')]
  assert.equal(pageRelaid(ENGLISH_PAGE, frontWords([], 'en')), ENGLISH_PAGE); const now = pageRelaid(ENGLISH_PAGE, frontWords(rows, 'en')); assert.equal(now.about.title, 'Another title'); assert.equal(now.about.body, ENGLISH_PAGE.about.body); assert.deepEqual(frontWords(rows, 'hi'), {})
  assert.equal(homeFor(rows, 'hi', ROOM_GROUPS, FEATURE_GROUPS).own('copper'), '/media/a.webp'); assert.ok(SAID.length > 80)
})
it('takes no order for what is not offered', () => {
  const o = offerOf({ categories: ['gift'], orders: ['vessel'], stones: ['silver', 'brass'], finishes: [], tallest: 100, promise: 'Ask us.', asks: true })
  assert.deepEqual([ids(o.categories), ids(o.kinds), ids(o.stones), o.finishes.length, o.promise], [['gift'], ['vessel'], ['silver', 'brass'], FINISHES.length, 'Ask us.'])
  assert.deepEqual(fitting({ kind: 'figure', stone: 'brass', finish: 'smooth', height: 250, inscription: 'x' }, o), { kind: 'vessel', stone: 'brass', finish: 'smooth', height: 100, inscription: 'x' })
})
