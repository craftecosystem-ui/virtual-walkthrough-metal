/**
 * Photographs the running museum for the home page: by evening unless a picture names its hour, English, with everything loaded. Which pictures, and from where: landing-shots.mjs.
 *   node scripts/look/home.mjs http://localhost:3000 public/brand/landing high                 every picture that has not been taken yet
 *   node scripts/look/home.mjs http://localhost:3000 public/brand/landing high f-map,f-photo   only these; `all`: every one, anew
 *   node scripts/look/home.mjs list                                                            pictures that came from a run on GitHub were looked at and copied into public/brand/landing: only the list is written anew, and what still has no picture is named
 * A folder of its own gets the other places for a card too (`more` in landing-shots.mjs), as f-lip-2.webp and so on, to choose from. All are 1280 x 720 and without the museum's buttons.
 * Into public/brand/landing it writes app/landing/captured.json too, and the page shows a picture only when it is named there. Somebody looks at each before that.
 */
import { told } from './without.mjs'
import fs from 'node:fs'
import path from 'node:path'
import pp from 'puppeteer-core'
import { PANELS, SHOTS } from './landing-shots.mjs'
import { noted } from './landing-seen.mjs'
import { unasked } from './unasked.mjs'

const [base = 'http://localhost:3000', out = 'out', tier = 'high', which = ''] = process.argv.slice(2), wait = (ms) => new Promise((f) => setTimeout(f, ms)); let wrong = 0; if (process.argv[2] !== 'list') fs.mkdirSync(out, { recursive: true })
const only = which && which !== 'all' ? which.split(',') : null, HOME = 'public/brand/landing', asked = (s) => !(s.spare && path.resolve(out) === path.resolve(HOME)) && (only ? only.includes(s.name) : which === 'all' || (!s.again && !fs.existsSync(path.join(HOME, `${s.name}.webp`))))
const listed = () => fs.writeFileSync('app/landing/captured.json', `${JSON.stringify({ note: 'Written by scripts/look/home.mjs: the pictures in public/brand/landing/.', files: fs.readdirSync(HOME).filter((f) => /\.(webp|webm|mp4)$/.test(f)).sort() }, null, 1)}\n`)
if (process.argv[2] === 'list') {
  listed(); const { FEATURE_GROUPS, ROOM_GROUPS } = await import('../../app/landing/cards.ts'), left = [...ROOM_GROUPS.flat().map((r) => r.room), ...FEATURE_GROUPS.flat().map((f) => f.image), 'hero-gold', 'hero-gold-tall', 'f-walk'].filter((n) => !fs.existsSync(path.join(HOME, `${n}.webp`)))
  if (left.length) console.error(`no picture yet: ${left.join(', ')}`); process.exit(left.length ? 1 : 0)
}
/** Nothing of the page but the museum itself, and the thing `over` it if one is named; the little map is drawn on a canvas too and goes with the rest. */
const alone = (p, over, sharp = false) => p.evaluate(([sel, clear]) => {
  for (const c of document.querySelectorAll('canvas')) c.toggleAttribute('data-taken', c.clientWidth > innerWidth * 0.6 && !(sel && c.closest(sel)))
  const it = sel && [...document.querySelectorAll(sel)].find((e) => e.clientWidth); it?.setAttribute('data-over', '')
  if (!document.getElementById('alone')) { const s = document.createElement('style'); s.id = 'alone'; s.textContent = 'body * { visibility: hidden !important } canvas[data-taken], [data-over], [data-over] * { visibility: visible !important } dialog::backdrop { background: none !important; backdrop-filter: none !important } .ui-lang .ui-quality__menu[data-over] { width: 780px !important; translate: -44px 0 } [data-over] .ui-tongues { grid-template-columns: repeat(4, 1fr) !important; max-height: none !important } .st-seals[data-over] { background: rgb(247, 243, 235) !important; padding: 12px 0 !important; gap: 12px !important } .st-seals[data-over] .st-seal { width: 44px !important; height: 44px !important } .st-seals[data-over] b { font-size: 13px } [data-over] :is(.mm-caption, .mm-north) { visibility: hidden !important }'; document.head.append(s) }
  if (it && !clear) document.head.insertAdjacentHTML('beforeend', '<style>canvas[data-taken] { filter: brightness(.5) blur(5px) }</style>')
}, [over, sharp])
/** The piece of the page round a thing, sixteen to nine: all of it with some air, or its upper part from edge to edge. */
const round = (p, top) => p.evaluate((up) => { const b = document.querySelector('[data-over]').getBoundingClientRect(), w = up ? b.width + 24 : Math.max(b.width, (b.height * 16) / 9) * 1.1, h = (w * 9) / 16, k = Math.min(1, innerWidth / w, innerHeight / h), W = w * k, H = h * k, inside = (v, most) => Math.min(Math.max(0, v), most); /* never beyond the window: there the browser would lay the page out anew */ return { x: inside(b.x + b.width / 2 - W / 2, innerWidth - W), y: inside(up ? b.y - 12 : b.y + b.height / 2 - H / 2, innerHeight - H), width: W, height: H } }, top)
/** As large as all the pictures of the page: 1280 x 720. */
const fitted = (p, b64) => p.evaluate(async (b) => { const i = new Image(); i.src = `data:image/png;base64,${b}`; await i.decode(); const c = document.createElement('canvas'); c.width = 1280; c.height = 720; const m = await createImageBitmap(i, { resizeWidth: 1280, resizeHeight: 720, resizeQuality: 'high' }); c.getContext('2d').drawImage(m, 0, 0); return c.toDataURL('image/webp', 0.86).split(',')[1] }, b64)
/** A passport as one has it after a morning in the museum. */
const SEALS = ['chain', 'round', 'copper', 'bronze', 'brass', 'thread', 'gold', 'fire', 'market', 'lamps', 'game-strike', 'game-pour']
const key = async (p, k, shift = false) => { if (shift) await p.keyboard.down('Shift'); await p.keyboard.press(k); if (shift) await p.keyboard.up('Shift') }
/** On a machine without a graphics card (ANGLE=swiftshader, a hosted Linux runner) a picture takes seconds: while things are fetched it draws small ones, and the photograph is taken from whole ones. */
const SLOW = process.env.ANGLE === 'swiftshader'
const size = (p, k) => p.evaluate((n) => { const e = window.__museum.engine; e.fixedScale = true; e.scale = n; e.fit() }, k)
const frames = (p, n = SLOW ? 12 : 2) => p.evaluate((k) => new Promise((done) => { const f = () => (k-- ? requestAnimationFrame(f) : done()); f() }), n)
/** Everything in sight is here, and the dark between two rooms is over. */
const whole = (p) => p.waitForFunction(() => { const e = window.__museum?.engine; return e?.settled && e.post.fade >= 1 && e.post.shut >= 1 }, { timeout: SLOW ? 1200000 : 420000, polling: 500 }).then(() => true, () => false)
/** The small bells seen from outside: the true ones are fetched too, and the picture waits until none stands there as a plain shell. Says in which form each is drawn. */
const bells = async (p, name) => {
  const ok = await p.waitForFunction(() => {
    const e = window.__museum.engine, h = e.house, true_ = [...new Set(h.suites.filter((s) => h.farBell(s)).map((s) => s.far))]; for (const s of true_) { s.seen = performance.now(); if (s.state === 'away') void h.bring(s) }
    return e.plain.small.every((m) => !m.visible) && true_.every((s) => s.state === 'here' || s.gave)
  }, { timeout: SLOW ? 1200000 : 420000, polling: 500 }).then(() => true, () => false)
  await whole(p); await frames(p, 4)
  const said = await p.evaluate(() => { const e = window.__museum.engine, h = e.house, on = (s) => `${s.state}${s.places.some((q) => q.root.visible) ? ' drawn' : s.places.some((q) => q.hid) ? ' behind' : ''}`; return { shells: [...e.plain.bells].filter(([, m]) => m.visible && e.plain.outside.visible).map(([id]) => id), forms: h.suites.filter((s) => h.farBell(s)).map((s) => `${s.far.id}: true ${on(s.far)}, light ${on(s)}`), settled: e.settled } })
  console.log('      bells', name, JSON.stringify(said)); return ok && !said.shells.length
}
/** For one picture: `clear`, nobody stands nearer than so many metres; `free`, corners in the window (0 to 1) between which no ring passes before the bell, or as little as can be, and `bare`, none passes at all, near or far (the moon): of the rings' own timetable the best moment of a day is taken, and held; `when` names the moment itself. What it gives back puts both right again. */
const arranged = async (p, { clear = 0, free = null, bare = null, when = null }) => {
  if (!clear && !free && !bare && !when) return async () => {}
  console.log('      arranged', await p.evaluate((far, shape, moon, named) => {
    const e = window.__museum.engine, c = e.camera, v = c.position.clone(), back = [], places = e.house.suites.flatMap((q) => q.places); let gone = 0, best = null
    if (far) for (const { folk, turn } of places) { if (!folk) continue; const was = folk.crowd, people = was.people.filter((q) => { v.fromArray(q.at).applyMatrix4(turn); return Math.hypot(v.x - c.position.x, v.z - c.position.z) >= far }); gone += was.people.length - people.length; const put = (n) => { folk.crowd = n; folk.was = []; folk.word = '?' }; put({ ...was, people }); back.push(() => put(was)) }
    if (shape || moon || named) {
      const inside = (l, x, y) => !!l && l.reduce((t, [ax, ay], i) => { const [bx, by] = l[(i + 1) % l.length]; return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !t : t }, false), rings = places.flatMap((q) => q.rings), now = Date.now, start = now(), way = c.matrix.clone()
      const passes = (t) => rings.reduce((n, r) => {
        const own = r.ring, a = new r.swing.constructor(own).step(t / 1000, 0, false), l = r.along, every = 3 * Math.max(1, Math.floor(l.length / 1200)); way.makeRotationAxis(v.fromArray(own.axis).normalize(), ((a - own.start) * Math.PI) / 180)
        for (let i = 0; i < l.length; i += every) { v.set(l[i] - own.at[0], l[i + 1] - own.at[1], l[i + 2] - own.at[2]).applyMatrix4(way); v.x += own.at[0]; v.y += own.at[1]; v.z += own.at[2]; const d = v.distanceTo(c.position); v.applyMatrix4(c.matrixWorldInverse); if (v.z >= 0) continue; v.applyMatrix4(c.projectionMatrix); const x = (v.x + 1) / 2, y = (1 - v.y) / 2; /* a band is about a metre and a half to either side of its middle, and near the eye that is much */ const up = 1.6 / d / (2 * Math.tan((c.fov * Math.PI) / 360)), on = (o) => [[0, 0], [up / c.aspect, 0], [-up / c.aspect, 0], [0, up], [0, -up]].some(([i2, j]) => inside(o, x + i2, y + j)); if (on(moon) || (d < Math.hypot(c.position.x, c.position.z) && on(shape))) n += 1 / d } return n }, 0)
      if (named) best = { n: passes(Date.parse(named)), t: Date.parse(named) }; else for (let k = 0; k < 5760; k++) { const t = start + k * 15000, n = passes(t); if (!best || n < best.n - 1e-6) best = { n, t } }
      Date.now = () => best.t; back.push(() => { Date.now = now })
    }
    window.__back = () => back.forEach((f) => f()); return JSON.stringify({ gone, ...(best && { crossing: +best.n.toFixed(3), at: new Date(best.t).toISOString() }) })
  }, clear, free, bare, when))
  await wait(1500); await whole(p); await frames(p); return () => p.evaluate(() => window.__back())
}
/** What is done before the picture of a panel. */
const ACT = {
  strike: async (p) => { await p.waitForSelector('.gc-strike', { timeout: SLOW ? 240000 : 20000 }); await key(p, 'KeyB'); await wait(350) },
  // the tenth second, held still until the bell and all about it is there
  film: async (p) => { await p.waitForSelector('.st-seek', { timeout: 60000 }); await p.click('.ui-tour__play'); await p.$eval('.st-seek', (i) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, '10'); i.dispatchEvent(new Event('input', { bubbles: true })) }); await wait(3000); await whole(p); await wait(3000) },
  aloft: async (p) => { await key(p, 'KeyU'); await p.waitForSelector('.st-aloft__bar', { timeout: 60000 }); await wait(1500); await whole(p); await key(p, 'ArrowRight'); await wait(6000); await whole(p) },
  // the browser's own false microphone: it gives a short tone every second
  echo: async (p) => { await p.waitForSelector('.gv-press:not(:disabled)', { timeout: SLOW ? 600000 : 60000 }); await p.click('.gv-press'); await p.waitForSelector('.gv[data-on]:not([data-state="asking"])', { timeout: SLOW ? 240000 : 20000 }) },
  stop: async (p) => { await p.click('.ui-tour__play'); await wait(1500) }, map: async (p) => { await key(p, 'KeyM', true); await wait(2500) }, passport: async (p) => { await key(p, 'KeyK'); await wait(2500) },
  languages: async (p) => { await p.click('.ui-lang > button'); await wait(700) },
  closer: async (p, s) => { await key(p, 'KeyC'); await wait(9000); for (const k of s.keys) { await (k === 'turn' ? key(p, 'ArrowRight', true) : p.keyboard.press(k)); await wait(400) } await wait(4000) },
  // the floor is clicked where it is free, and the ring is held while the picture is taken
  tap: async (p, s) => {
    const w = s.w ?? 1600, h = s.h ?? 900
    for (const [x, y] of [[0.5, 0.76], [0.42, 0.78], [0.58, 0.78], [0.36, 0.82], [0.64, 0.82], [0.5, 0.88], [0.3, 0.75], [0.7, 0.75]]) {
      await p.mouse.move(x * w, y * h); await wait(400); if (!(await p.evaluate(() => window.__museum.engine.visitor.marks?.want > 0))) continue
      await p.mouse.click(x * w, y * h); await wait(150)
      if (await p.evaluate(() => { const m = window.__museum.engine.visitor.marks; if (!m.going) return false; Object.defineProperty(m, 'since', { get: () => 0.42, set() {} }); return true })) return void (await wait(500))
    }
    throw new Error('no free floor to click')
  },
  photo: async (p) => { await key(p, 'KeyP'); await wait(2500); await p.mouse.move(500, 300); await p.mouse.move(520, 320); await wait(700) },
  views: async (p, s) => { await key(p, 'KeyP'); await wait(1500); await p.evaluate((k) => document.querySelectorAll('.st-frames button')[k]?.click(), s.frame ?? 0); await wait(3000); await whole(p); await p.mouse.move(500, 300); await p.mouse.move(520, 320); await wait(700) },
}
/** A picture that is all but black is a mistake, whatever the program says of itself. */
const dark = (p, png) => p.evaluate(async (b) => { const i = new Image(); i.src = `data:image/webp;base64,${b}`; await i.decode(); const c = document.createElement('canvas'); c.width = 160; c.height = 100; const x = c.getContext('2d'); x.drawImage(i, 0, 0, 160, 100); const d = x.getImageData(0, 0, 160, 100).data; let n = 0; for (let k = 0; k < d.length; k += 4) if (Math.max(d[k], d[k + 1], d[k + 2]) < 9) n++; return n / 16000 }, png)

/** One browser for all, for a new one builds every shader again; and the rooms are walked through in one page, as a visitor would, where that shows the same. After a mistake both are new. */
let b = null, walk = null, walked = ''
const fresh = async () => { await b?.close().catch(() => {}); b = walk = null }
const all = [...SHOTS, ...PANELS.map((q) => ({ ...q, panel: true }))]; if (only) all.sort((x, y) => only.indexOf(x.name) - only.indexOf(y.name)) // asked for by name: in the order of asking
for (const s of all) {
  if (!asked(s)) continue
  if (s.hour === 'night' && !/const OPEN\b[^=]*= \[[^\]]*'night'/.test(fs.readFileSync('src/metal/sky/sun.ts', 'utf8'))) { console.log(`left out: ${s.name}, the night is not open yet`); continue }
  const { rooms } = JSON.parse(fs.readFileSync('public/rooms/index.json', 'utf8')), away = (s.built ?? []).filter((k) => !rooms[k] || rooms[k].waits)
  if (away.length) { wrong++; console.log(`WRONG ${s.name}: ${away.join(', ')} not built yet, or waiting for the first look`); continue }
  const w = s.w ?? 1600, h = s.h ?? 900
  b ??= await pp.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', headless: true, protocolTimeout: 1500000, defaultViewport: null, args: [...(all.some((q) => q.act === 'echo' && asked(q)) ? ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] : []), '--mute-audio', '--no-sandbox', '--ignore-gpu-blocklist', '--disable-gpu-watchdog', '--enable-unsafe-swiftshader', `--use-angle=${process.env.ANGLE ?? (process.platform === 'darwin' ? 'metal' : 'default')}`] })
  let bad = false
  try {
    const alike = !s.panel && !s.gong && !s.act && !SLOW ? `${w}x${h} ${s.hour ?? 'day'}` : '', again = !!alike && walk && walked === alike; if (walk && !again) { await walk.browserContext().close(); walk = null }
    const p = again ? walk : await (await b.createBrowserContext()).newPage(), [link, hash] = (s.link ?? `?room=${s.room}`).split('#'); await p.setViewport({ width: w, height: h, deviceScaleFactor: s.over || s.part ? 2 : 1 }); await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }])
    if (s.act === 'passport') await p.evaluateOnNewDocument((l) => { try { localStorage.setItem('metal.passport.v1', JSON.stringify(Object.fromEntries(l.map((k) => [k, Date.now()])))) } catch { /* a page without a store of its own */ } }, SEALS)
    if (!again) await unasked(p, s.name, () => wrong++)
    if (!again) await p.goto(`${base}/gallery?lang=en&noanalytics&nolive&hour=${s.hour ?? 'day'}&quality=${tier}&autostart&noarrival${link.replace('?', '&')}${hash ? `#${hash}` : ''}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
    await p.waitForFunction(() => ['entered', 'film', 'walk', 'inspect'].includes(window.__museum?.store.getState().phase), { timeout: 420000, polling: 500 })
    if (s.hour && (await p.evaluate(() => window.__museum.store.getState().hour)) !== s.hour) { console.log(`later ${s.name}: nobody can choose its hour yet`); continue }
    // a work that may be seen in the room only stays out of every picture that is shown elsewhere; and a slow machine takes longer, never coarser
    await p.evaluate(() => { const e = window.__museum.engine; e.works.forShow = true }); await size(p, SLOW ? 0.2 : 1)
    let to = s; const stand = () => p.evaluate((at, lens, gong) => { const e = window.__museum.engine; if (at) { e.teleport(...at); e.fov = lens; /* a visitor's view is never narrower than 62 degrees across; closer than that one leans in, as with the wheel */ const k = Math.tan((31 * Math.PI) / 180) / e.camera.aspect / Math.tan((lens * Math.PI) / 360); if (k > 1) e.visitor.lean2 = e.visitor.near = k } if (gong === 'crown') e.gong.lift() /* the gong closes the Crown's floor, as for whoever came up with it */; else if (gong) e.gong.set(gong) }, to.at, to.lens, to.gong)
    if (!s.panel) { await stand(); await alone(p) }
    if (s.act === 'stop') { await p.waitForSelector('.ui-tour__play', { timeout: SLOW ? 240000 : 30000 }); await p.click('.ui-tour__play') } // the guide waits until all is there, or it would have looked elsewhere by then
    await wait(1500); const rest = s.act === 'film' || (await whole(p)); if (s.act !== 'film') await wait(12000) // what the program says on arrival has gone by then
    if (s.gong) { await stand(); await wait(1500); await whole(p) } // the shaft was built round an empty place
    await size(p, 1); if (s.act) await ACT[s.act](p, s)
    if (SLOW && !['strike', 'stop'].includes(s.act)) { await whole(p); await size(p, 1) } await frames(p); if (/^(photo|views)$/.test(s.act ?? '')) { await p.evaluate(() => { setInterval(() => dispatchEvent(new PointerEvent('pointermove')), 400) }); await wait(3000); await frames(p) }
    if (s.panel) { await alone(p, s.over, !!s.part); await wait(400); await frames(p) }
    let right = await arranged(p, s); const rung = !s.bells || (await bells(p, s.name)); const own = /^hero/.test(s.name), picture = async () => { const png = await p.screenshot({ type: own ? 'webp' : 'png', ...(own ? { quality: 84 } : {}), encoding: 'base64', captureBeyondViewport: false, ...(s.over && !s.part ? { clip: await round(p, s.top) } : to.part ? { clip: { x: to.part[0] * w, y: to.part[1] * h, width: to.part[2] * w, height: to.part[2] * h } } : {}) }); return own ? png : fitted(p, png) }
    const there = s.works ? await p.evaluate((at) => { const l = [...window.__museum.engine.placed.values()].filter((q) => q.slot.id.startsWith(at)); return l.length > 0 && l.every((q) => q.far || q.near || q.full) }, s.works) : !s.needs || (await p.$(s.needs)) !== null, taken = await picture(), black = await dark(p, taken), without = await told(p, s.name), ok = rest && there && rung && black < 0.6 && !without; if (!ok) wrong++; const seen = ok && path.resolve(out) !== path.resolve(HOME) ? await noted(p, s).catch((e) => void console.log(`      not noted what it shows: ${String(e.message ?? e).slice(0, 200)}`)) : null; await right()
    if (seen) fs.writeFileSync(path.join(out, `${s.name}.json`), `${JSON.stringify(seen)}\n`)
    // one that is wrong is kept beside the others to be looked at, never among the pictures of the page
    if (ok || path.resolve(out) !== path.resolve(HOME)) fs.writeFileSync(path.join(out, `${ok ? '' : 'wrong-'}${s.name}.webp`), Buffer.from(taken, 'base64'))
    console.log(ok ? 'ok   ' : 'WRONG', s.name, rest ? '' : 'not all of it is here', rung ? '' : 'a small bell is a plain shell or did not come', there ? '' : `nothing of ${s.works ?? s.needs}`, black < 0.6 ? '' : `${Math.round(black * 100)} % of it is black`)
    // other places for the same card: only beside a trial, never among the pictures of the page
    if (path.resolve(out) !== path.resolve(HOME)) for (const [k, m] of (s.more ?? []).entries()) { to = m; await size(p, SLOW ? 0.2 : 1); await stand(); await wait(1500); const all = await whole(p); await wait(1500); await size(p, 1); await whole(p); await frames(p); right = await arranged(p, { ...s, ...m }); fs.writeFileSync(path.join(out, `${s.name}-${k + 2}.webp`), Buffer.from(await picture(), 'base64')); await right(); console.log(all ? 'more ' : 'MORE, not all of it is here', `${s.name}-${k + 2}`) }
    if (alike) { walk = p; walked = alike } else await p.browserContext().close()
  } catch (e) { wrong++; bad = true; console.log(`WRONG ${s.name}: ${String(e.message ?? e).slice(0, 300)}`) } finally { if (bad) await fresh() }
}
await fresh()
if (path.resolve(out) === path.resolve(HOME)) listed()
if (wrong) { console.error(`${wrong} wrong`); process.exitCode = 1 }
