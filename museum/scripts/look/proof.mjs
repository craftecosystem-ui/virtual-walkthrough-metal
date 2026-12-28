/**
 * Works whose archives are not proven yet (`-draw`), drawn once by the engine, each on its own stand in its own room. They come into this one look and never into
 * the museum: sources.json refuses such archives, and nothing here is kept.
 *   node scripts/look/proof.mjs lay <delivery>         fetches the archives of proof.json, compares their digests and lays their works into the checkout of this run
 *   node scripts/look/proof.mjs draw <address> <out>   three pictures a work, and a sheet a room: from near, from 4 m, and from 4 m with the far file alone
 */
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fetched, trianglesOf } from '../deploy/gather.mjs'
import { unasked } from './unasked.mjs'

const [what, a, b, tier = 'medium'] = process.argv.slice(2), read = (f) => JSON.parse(fs.readFileSync(f, 'utf8')), write = (f, v) => fs.writeFileSync(f, `${JSON.stringify(v, null, 1)}\n`), TOLD = path.join(os.tmpdir(), 'proof.json')
const round = (v) => +v.toFixed(4)
/** The works that are never shown. */
const HELD = read(new URL('../pieces/refused.json', import.meta.url))

/** The works an archive tells of, as a list or by their names. */
/** Whether a work stays on its stand when another is laid there: only where the room was built for the two of them together. */
export const stays = (stand, id, other) => !!stand?.second && [stand.work, stand.second.work].includes(id) && [stand.work, stand.second.work].includes(other)
/** What one machine of several draws (`part`: "2-3", the second of three; nothing: all of it), so that each has about as many works. `rooms`: the room of every work.
 *  A room with many works is shared out in pieces of at most `most`: { room, from, to, piece }; `piece` is 0 for a room that is whole. Entering a room takes as long as three works. */
export function parted(rooms, part, most = 14) {
  const n = new Map(); for (const r of rooms) n.set(r, (n.get(r) ?? 0) + 1)
  const all = [...n].flatMap(([room, k]) => { const c = part ? Math.ceil(k / most) : 1; return Array.from({ length: c }, (_, i) => ({ room, from: Math.round((k * i) / c), to: Math.round((k * (i + 1)) / c), piece: c > 1 ? i + 1 : 0 })) }); if (!part) return all
  const m = /^([1-9])-([1-9])$/.exec(part); if (!m || +m[1] > +m[2]) throw new Error(`PART: ${part}`)
  const heaps = Array.from({ length: +m[2] }, () => ({ of: 0, own: [] })); for (const q of all.sort((a, b) => b.to - b.from - (a.to - a.from) || (a.room < b.room ? -1 : a.room > b.room ? 1 : a.from - b.from))) { const h = heaps.reduce((a, b) => (b.of < a.of ? b : a)); h.of += q.to - q.from + 3; h.own.push(q) }
  return heaps[+m[1] - 1].own
}
export function listed(said) {
  const l = Array.isArray(said) ? said : said?.works ?? said; if (!l || typeof l !== 'object') throw new Error('it names no works'); return Array.isArray(l) ? l : Object.entries(l).map(([id, v]) => ({ id, ...v }))
}
/** Width, height and depth in metres, in both ways the makers write them. */
export function sized(w) {
  if (!/^[0-9a-zA-Z_.-]{3,40}$/.test(w?.id ?? '')) throw new Error('not the name of a work'); const m = w.size_m ?? {}, l = [m.width_x ?? m.x, m.height_y ?? m.y, m.depth_z ?? m.z]; if (!l.every((v) => typeof v === 'number' && v > 0 && v < 20)) throw new Error('no size'); return l
}

/** Two grey pictures are the same when at most two dots in a thousand differ by more than six steps, and the picture is not black. */
export function sameShot(one, two) {
  if (!one?.length || one.length !== two?.length) return false; let sum = 0, off = 0
  for (let i = 0; i < one.length; i++) { sum += one[i]; if (Math.abs(one[i] - two[i]) > 6) off++ } return sum / one.length > 2 && off <= one.length * 0.002
}

/** Where a work stands: the place the museum gives it, or else the one its archive names. */
export const placed = (w, all, stands) => { const own = all.find((p) => p.id === w.id)?.slot; return own && stands.some((s) => s.id === own) ? own : w.stand }

if (what === 'lay' && a) {
  const F = { all: 'src/metal/world/collection.json', dims: 'src/metal/content/dims.json', works: 'scripts/deploy/works.json', index: 'public/rooms/index.json', plan: 'src/metal/world/drawn.json' }, all = read(F.all), dims = read(F.dims), works = read(F.works), index = read(F.index), plan = read(F.plan), proven = read('scripts/deploy/proven.json'), told = [], left = [], fresh = new Set(), named = new Set(Object.entries(index.rooms).filter(([, r]) => Object.values(r.stands ?? {}).some((q) => q.work)).map(([k]) => k)) // a room that names no work on its stands is not told one: the works beside it would be taken for strays
  for (const r of read(new URL('./proof.json', import.meta.url))) {
    const to = fs.mkdtempSync(path.join(os.tmpdir(), 'proof-')); try { await fetched(r, to) } catch (x) { console.log(`::warning::${r.zip} is left out: ${x.message}`); left.push(r.zip); continue }
    let l; try { l = listed(read(path.join(to, 'sources.json'))) } catch (x) { console.log(`::warning::${r.zip} is left out: its list cannot be read: ${x.message}`); left.push(r.zip); continue }
    for (const w of l) try {
      if (HELD.includes(w.id)) { console.log(`${w.id} ${w.title}: not to be shown`); continue }
      w.stand = placed(w, all, plan.stands); const [x, h, d] = sized(w), at = (k) => path.join(to, 'works', w.id + k); if (!plan.stands.some((s) => s.id === w.stand)) throw new Error(`no stand ${w.stand}`); if (!['.far.glb', '.glb', '.full.glb'].some((k) => fs.existsSync(at(k)))) throw new Error('no file of it')
      const area = 2.6 * (x * h + x * d + h * d) * 1e6, sums = {}, fine = [512, 1024, 2048].map((px, k) => round(Math.max([3, 0.5, 0.2][k], Math.sqrt(area / (px * px * 0.6)))))
      for (const k of ['.far.glb', '.glb', '.full.glb']) { const f = at(k); if (!fs.existsSync(f)) continue; fs.copyFileSync(f, path.join(a, 'pieces', w.id + k)); sums[w.id + k] = works.files[w.id + k] = createHash('sha256').update(fs.readFileSync(f)).digest('hex') }
      if (!fs.existsSync(at('.far.glb')) && fs.existsSync(at('.glb'))) { const f = path.join(a, 'pieces', `${w.id}.far.glb`), { lightOf } = await import('../pieces/light.mjs'), light = await lightOf(new Uint8Array(fs.readFileSync(at('.glb')))); fs.writeFileSync(f, light); works.files[`${w.id}.far.glb`] = createHash('sha256').update(light).digest('hex') } // made for it, so no sum of its archive
      { const far = path.join(a, 'pieces', `${w.id}.far.glb`), { farGrain } = await import('../pieces/shift.mjs'); if (fs.existsSync(far) && fs.existsSync(at('.glb'))) fine[0] = Math.max(fine[2] * 1.25, (await farGrain(new Uint8Array(fs.readFileSync(at('.glb'))), new Uint8Array(fs.readFileSync(far)), [x, h, d])).grain) } // measured: 3 mm for all let small works be drawn with their fine file from any distance
      works.missing = works.missing.filter((m) => m.id !== w.id); if (!dims[w.id]) dims[w.id] = { w: round(x), h: round(h), d: round(d), triangles: 1, bytes: 1, fine }; else if (dims[w.id].fine?.[0] === 3) dims[w.id].fine = [fine[0], ...dims[w.id].fine.slice(1)]
      const was = all.findIndex((p) => p.id === w.id), row = was >= 0 ? { ...all[was], slot: w.stand } : { id: w.id, title: w.title, place: '', date: '', material: '', text: '', slot: w.stand, height: round(h), real: round(h), model: `/pieces/${w.id}`, credit: w.credit ?? '', source: '', license: 'Workshop', confirmed: true, ...(w.below_m ? { below: w.below_m } : {}) }
      if (was >= 0) all.splice(was, 1); for (let i = all.length - 1; i >= 0; i--) if (all[i].slot === w.stand && !stays(index.rooms[w.stand.split('-')[0]]?.stands?.[w.stand], w.id, all[i].id)) all.splice(i, 1); all.push(row)
      const own = index.rooms[w.stand.split('-')[0]], room = !!own?.stands?.[w.stand]; if (own) { own.stands ??= {}; if (own.stands[w.stand]?.second?.work !== w.id) own.stands[w.stand] = { top: 1.1, ...own.stands[w.stand], ...(named.has(w.stand.split('-')[0]) && { work: w.id }) } }
      for (let i = told.length - 1; i >= 0; i--) if (told[i].id === w.id || (told[i].stand === w.stand && !stays(own?.stands?.[w.stand], w.id, told[i].id))) told.splice(i, 1)
      const near = fs.existsSync(at('.glb')) ? fs.readFileSync(at('.glb')) : null
      told.push({ id: w.id, title: w.title, stand: w.stand, room: w.stand.split('-')[0], from: r.from, zip: r.zip, sha256: r.sha256, files: sums, dims: { w: round(x), h: round(h), d: round(d), triangles: near ? trianglesOf(near) : 0, bytes: near?.length ?? 0, fine }, packed: room }); console.log(`${w.id} ${w.title}: ${w.stand}${room ? '' : ', which its packed room does not have'}`)
    } catch (x) { console.log(`WRONG ${w?.id} of ${r.zip}: ${x.message}`); left.push(`${w?.id} (${r.zip}): ${x.message}`) }
  }
  for (let i = told.length - 1; i >= 0; i--) { const was = proven.find((q) => q.id === told[i].id); if (was && Object.entries(told[i].files).every(([f, sum]) => was.files[f] === sum)) { console.log(`${told[i].id}: proven in run ${was.run}`); fresh.add(told[i].room); told.splice(i, 1) } }
  // works that are looked at once more, though the museum has them: again.json, by the step they are drawn in ({ "medium": [...], "high": [...] })
  for (const [step, ids] of Object.entries(read(new URL('./again.json', import.meta.url)))) for (const id of ids) { const p = all.find((q) => q.id === id), room = p?.slot.split('-')[0]; if (!p) { left.push(`${id} (again.json): the collection does not name it`); continue } told.push({ id, title: p.title, stand: p.slot, room, zip: 'looked at again', files: {}, again: step, packed: !!index.rooms[room]?.stands?.[p.slot] }) }
  plan.finished = [...new Set([...(plan.finished ?? []), ...fresh, ...told.map((t) => t.room)])]; write(F.all, all); write(F.dims, dims); write(F.works, works); write(F.index, index); fs.writeFileSync(F.plan, JSON.stringify(plan)); write(TOLD, told); if (left.length) console.log(`::warning::not drawn: ${left.join(', ')}`)
} else if (what === 'draw' && a && b) {
  const { default: pp } = await import('puppeteer-core'), { default: sharp } = await import('sharp'), only = process.env.ROOMS?.split(' ').filter(Boolean) ?? [], all = read(TOLD).filter((w) => (!only.length || only.includes(w.room)) && (w.again ?? 'medium') === tier), W = 960, H = 720, wait = (ms) => new Promise((f) => setTimeout(f, ms)); let wrong = 0; fs.mkdirSync(b, { recursive: true }); write(path.join(b, 'told.json'), all) // what proven.json is written from
  // a picture is final when the work shows the file it asks for and two pictures ten seconds apart are the same and not black, whatever else in the room still loads
  const still = async (p, id, most) => {
    const end = Date.now() + most, look = async () => sharp(await p.screenshot()).greyscale().raw().toBuffer(), done = () => p.evaluate((id) => { const e = window.__museum.engine, q = e.placed.get(id), l = q && e.works.wants(q), mine = !!q?.root.visible && !!(q[l] || (l === 'near' && q.full)) && e.post.fade >= 1; return { mine, all: mine && e.house.idle && e.works.idle && e.whole } }, id)
    while (Date.now() < end) {
      const q = await done(); if (!q.mine) { await wait(500); continue }
      const one = await look(); await wait(q.all ? 2500 : 10000); if (sameShot(one, await look()) && (await done()).mine) return true
    }
    return false
  }
  for (const { room, from, to, piece } of parted(all.map((w) => w.room), process.env.PART)) {
    const mine = all.filter((w) => w.room === room).slice(from, to), shots = []
    const browser = await pp.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', headless: true, protocolTimeout: 600000, defaultViewport: { width: W, height: H, deviceScaleFactor: 1 }, args: ['--mute-audio', '--no-sandbox', '--ignore-gpu-blocklist', '--disable-gpu-watchdog', `--use-angle=${process.platform === 'darwin' ? 'metal' : 'default'}`] })
    try {
      const p = await browser.newPage(); p.on('pageerror', (e) => { wrong++; console.log(`WRONG ${room}: ${String(e.message ?? e).slice(0, 300)}`) })
      await unasked(p, room, () => wrong++)
      await p.goto(`${a}/gallery?lang=en&noanalytics&nolive&quality=${tier}${process.env.GLEAM ? `&gleam=${process.env.GLEAM}` : ''}&autostart&noarrival&hour=gold&room=link`, { waitUntil: 'domcontentloaded', timeout: 120000 }); await p.waitForFunction(() => window.__museum?.store.getState().phase === 'entered', { timeout: 420000, polling: 500 })
      p.on('console', (m) => { if (/shader|program|GLSL/i.test(m.text())) { wrong++; console.log(`WRONG ${room}: ${m.text().slice(0, 1500)}`) } }); await p.evaluate(() => { window.__museum.engine.gl.debug.checkShaderErrors = true })
      await p.addStyleTag({ content: 'body *:not(:has(canvas)):not(canvas) { visibility: hidden !important }' })
      for (const w of mine) for (const [k, how] of ['near', '4 m', '4 m, far file'].entries()) {
        const there = await p.evaluate((id, k) => {
          const e = window.__museum.engine, q = e.placed.get(id); if (!q) return false; const size = Math.max(q.tall, q.radius * 2), far = k === 0 ? Math.max(0.35, size * 1.9) : 4, yaw = (e.faces(q) * Math.PI) / 180, mid = [q.slot.x, q.slot.y + q.tall / 2, q.slot.z], c = e.camera
          if (k === 2) e.works.wants = () => 'far'; else delete e.works.wants
          e.teleport(q.slot.x + Math.sin(yaw) * 1.3, q.slot.z - Math.cos(yaw) * 1.3, e.faces(q) + 180, 0, q.slot.y - 1); e.fov = Math.min(60, Math.max(4, (2 * Math.atan((size * (k ? 1.7 : 0.75)) / far) * 180) / Math.PI))
          const lift = q.tall < q.radius * 0.7 ? 0.707 : 0.2, out = Math.sqrt(1 - lift * lift) // what lies flat is seen from 45 degrees above
          let way = yaw // from 4 m only from where a visitor can stand: round the work until there is a floor and not the open eye
          if (k) { const y = e.visitor.pos.y, on = [0, 25, -25, 50, -50, 75, -75, 100, -100].map((a) => yaw + (a * Math.PI) / 180).find((a) => { const x = q.slot.x + Math.sin(a) * far * out, z = q.slot.z - Math.cos(a) * far * out; e.teleport(x, z, e.faces(q) + 180, 0, q.slot.y - 1); const v = e.visitor.pos; return Math.abs(v.y - y) < 0.7 && Math.hypot(v.x - x, v.z - z) < 0.6 }); if (on === undefined) e.teleport(q.slot.x + Math.sin(yaw) * 1.3, q.slot.z - Math.cos(yaw) * 1.3, e.faces(q) + 180, 0, q.slot.y - 1); else way = on }
          const lens = k ? 60 : e.fov // near the picture is drawn close to the work, however small it is; from 4 m as a visitor sees it
          e.rig = () => { if (c.fov !== lens) { c.fov = lens; c.updateProjectionMatrix() } c.position.set(mid[0] + Math.sin(way) * far * out, mid[1] + far * lift, mid[2] - Math.cos(way) * far * out); c.up.set(0, 1, 0); c.lookAt(...mid); c.updateMatrixWorld() }; return true
        }, w.id, k); if (!there) { wrong++; console.log(`WRONG ${w.id}: not placed on ${w.stand}`); break }
        await wait(1500); let rest = await still(p, w.id, k ? 180000 : 120000)
        if (!rest && k === 0) { // the camera may stand inside something: then from where a visitor stands
          await p.evaluate((id) => { const e = window.__museum.engine, q = e.placed.get(id), yaw = (e.faces(q) * Math.PI) / 180, c = e.camera, size = Math.max(q.tall, q.radius * 2), at = [q.slot.x + Math.sin(yaw) * 1.3, e.visitor.pos.y + 1.6, q.slot.z - Math.cos(yaw) * 1.3], mid = [q.slot.x, q.slot.y + q.tall / 2, q.slot.z]; e.fov = Math.min(60, Math.max(4, (2 * Math.atan((size * 0.75) / Math.hypot(at[0] - mid[0], at[1] - mid[1], at[2] - mid[2])) * 180) / Math.PI)); const lens = e.fov; e.rig = () => { if (c.fov !== lens) { c.fov = lens; c.updateProjectionMatrix() } c.position.set(...at); c.up.set(0, 1, 0); c.lookAt(...mid); c.updateMatrixWorld() } }, w.id); console.log('from where a visitor stands', w.id); rest = await still(p, w.id, 60000)
        }
        if (!rest) console.log('not at rest', w.id, await p.evaluate((id) => { const e = window.__museum.engine, q = e.placed.get(id); return JSON.stringify({ house: e.house.idle, works: e.works.idle, whole: e.whole, fade: e.post.fade, wants: q && e.works.wants(q), seen: q?.root.visible, camera: e.camera.position.toArray().map((v) => +v.toFixed(2)), visitor: [e.visitor.pos.x, e.visitor.pos.y, e.visitor.pos.z].map((v) => +v.toFixed(2)), zone: window.__museum.store.getState().zone, phase: window.__museum.store.getState().phase, film: e.film.playing, sight: e.sight && { zones: e.sight.zones, rooms: [...e.sight.rooms].slice(0, 12) }, gong: [e.gong.y, e.gong.state] }) }, w.id))
        const step = await p.evaluate((id) => { const q = window.__museum.engine.placed.get(id); return ['far', 'near', 'full'].find((l) => q[l]?.visible) ?? 'none' }, w.id), file = path.join(b, `${room}-${w.id}-${k}.png`); await p.screenshot({ path: file }); shots.push({ file, k, w, text: `${how}: ${step}${rest ? '' : ' (not at rest)'}` }); if (!rest) wrong++; console.log(rest ? 'ok   ' : 'WRONG', w.id, how, step)
        if (k === 0 && rest) { // the same view without the work: what differs is the work, so that its light can be measured
          await p.evaluate((id) => { const q = window.__museum.engine.placed.get(id); Object.defineProperty(q.root, 'visible', { configurable: true, get: () => false, set() {} }) }, w.id); await wait(2500); await p.screenshot({ path: path.join(b, `${room}-${w.id}-without.png`) })
          await p.evaluate((id) => { const q = window.__museum.engine.placed.get(id); Object.defineProperty(q.root, 'visible', { configurable: true, writable: true, enumerable: true, value: true }) }, w.id)
        }
      }
    } catch (e) { wrong++; console.log(`WRONG ${room}: ${String(e.message ?? e).slice(0, 300)}`) } finally { await browser.close().catch(() => {}) }
    const cw = 480, ch = 360, row = ch + 52, own = mine.filter((w) => shots.some((s) => s.w === w)), plain = (t) => t.replace(/[&<>]/g, ''); if (!own.length) continue
    try { const parts = await Promise.all(shots.map(async (s) => ({ input: await sharp(s.file).resize(cw, ch).toBuffer(), left: s.k * cw, top: own.indexOf(s.w) * row }))), words = shots.map((s) => `<text x="${s.k * cw + 8}" y="${own.indexOf(s.w) * row + ch + 19}">${plain(s.text)}</text>${s.k ? '' : `<text x="8" y="${own.indexOf(s.w) * row + ch + 41}" font-weight="bold">${plain(`${s.w.id}  ${s.w.title}  (${s.w.stand}, ${s.w.zip})`)}</text>`}`).join('')
    await sharp({ create: { width: cw * 3, height: own.length * row, channels: 3, background: '#fff' } }).composite([...parts, { input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${cw * 3}" height="${own.length * row}" font-family="Helvetica, Arial, sans-serif" font-size="15">${words}</svg>`), left: 0, top: 0 }]).jpeg({ quality: 88 }).toFile(path.join(b, `sheet-${room}${piece ? `-${piece}` : ''}.jpg`)) } catch (x) { wrong++; console.log(`WRONG ${room}: no sheet: ${x.message}`) }
  }
  if (wrong) { console.error(`${wrong} wrong`); process.exitCode = 1 }
} else if (process.argv[1]?.endsWith('proof.mjs')) { console.log('proof.mjs lay <delivery> | draw <address> <out>'); process.exitCode = 1 }
