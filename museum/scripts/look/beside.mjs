/**
 * Every room as its maker drew it, path by path, and beside it the engine's picture on High from the same camera.
 *   node scripts/look/beside.mjs fetch <drawn>                    the drawn pictures of the entered bakes, from the run that made each (kept there for three days); GH_TOKEN reads them
 *   node scripts/look/beside.mjs draw <address> <drawn> <out>     the engine's pictures and one sheet: door left, middle right
 * ROOMS: only these; PART: which of them, as 2/3. Under each picture its median brightness and the share that is burnt out; under a pair how far they are apart.
 * A drawing shows the room with the lamps of the bake. Where the lamps were listed anew since then (scripts/rooms/beams), the sheet says so.
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import sharp from 'sharp'

const W = 1280, H = 720, REPO = process.env.GITHUB_REPOSITORY ?? 'craftecosystem-ui/virtual-walkthrough-metal', ROOT = new URL('../../', import.meta.url), wait = (ms) => new Promise((f) => setTimeout(f, ms))
const json = (f) => JSON.parse(fs.readFileSync(new URL(f, ROOT), 'utf8'))
/** The two pictures of a room: the one from its door and the one from its middle, or what comes next to them. */
export const pairOf = (shots) => [['door', 'entry'], ['middle', 'second', 'across', 'walk-east', 'crown']].map((names) => names.map((n) => shots.find((s) => s.name === n)).find(Boolean)).filter(Boolean)
/** Where a drawn picture was taken from and what it looks at, in metres of the museum. In the bells the place is told by bearing and distance from the middle of the bell. */
export function cameraOf(q, axis = [0, 0]) {
  const rad = Math.PI / 180, eye = q.from ? [axis[0] + q.from[1] * Math.sin(q.from[0] * rad), q.high ?? 1.62, axis[1] - q.from[1] * Math.cos(q.from[0] * rad)] : [...q.eye]
  const at = q.az === undefined ? [...q.at] : [eye[0] + Math.sin(q.az * rad) * Math.cos(q.pitch * rad), eye[1] + Math.sin(q.pitch * rad), eye[2] - Math.cos(q.az * rad) * Math.cos(q.pitch * rad)]
  return { eye, at, fov: q.fov ?? 90 }
}
/** Median brightness (0 to 255), the share of points that are burnt out in per cent, and the brightness of a coarse grid. */
export async function measure(file) {
  const { data, info } = await sharp(file).resize(W, H, { fit: 'fill' }).removeAlpha().raw().toBuffer({ resolveWithObject: true }), many = new Uint32Array(256); let burnt = 0
  for (let i = 0; i < data.length; i += info.channels) { many[Math.round(0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2])]++; if (data[i] > 245 && data[i + 1] > 245) burnt++ }
  let median = 0, sum = 0; while ((sum += many[median]) < (W * H) / 2) median++
  return { median, burnt: (100 * burnt) / (W * H), coarse: await sharp(file).removeAlpha().greyscale().resize(32, 18, { fit: 'fill', kernel: 'cubic' }).raw().toBuffer() }
}
export const apart = (a, b) => a.coarse.reduce((s, v, i) => s + Math.abs(v - b.coarse[i]), 0) / a.coarse.length

function chosen() {
  const all = Object.entries(json('scripts/deploy/sources.json').rooms).filter(([id, r]) => /^[0-9a-f]{7,}$/.test(r.bake) && !['outside', 'crossings', 'shaft-mouth'].includes(id)).map(([id]) => id), asked = (process.env.ROOMS ?? '').split(/[ ,]+/).filter(Boolean), l = asked.length ? all.filter((r) => asked.includes(r)) : all, [k, n] = (process.env.PART || '1/1').split('/').map(Number)
  return l.filter((_, i) => i % n === k - 1)
}
const gh = (args, more = {}) => execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 1 << 28, ...more })
async function fetchDrawn(to) {
  for (const id of chosen()) try {
    const sha = JSON.parse(gh(['api', `repos/${REPO}/commits/${json('scripts/deploy/sources.json').rooms[id].bake}`])).sha, shots = JSON.parse(gh(['api', '-H', 'Accept: application/vnd.github.raw', `repos/${REPO}/contents/outbox/9/scenes/rooms/${id}/job.json?ref=${sha}`])).shots, two = pairOf(shots), dir = path.join(to, id); fs.mkdirSync(dir, { recursive: true })
    for (const { id: run } of JSON.parse(gh(['api', `repos/${REPO}/actions/runs?head_sha=${sha}&per_page=20`])).workflow_runs) {
      for (const a of JSON.parse(gh(['api', `repos/${REPO}/actions/runs/${run}/artifacts?per_page=100`])).artifacts.filter((x) => x.name.startsWith(`pictures-${id}-`) && !x.expired)) {
        const hold = fs.mkdtempSync(path.join(to, 'hold-')); gh(['run', 'download', String(run), '-R', REPO, '-n', a.name, '-D', hold])
        for (const s of two) { const f = fs.readdirSync(hold, { recursive: true }).map(String).find((p) => path.basename(p) === `${s.name}.png`); if (f) fs.copyFileSync(path.join(hold, f), path.join(dir, `${s.name}.png`)) }
        fs.rmSync(hold, { recursive: true })
      }
    }
    const there = two.filter((s) => fs.existsSync(path.join(dir, `${s.name}.png`))); fs.writeFileSync(path.join(dir, 'shots.json'), JSON.stringify(there)); console.log(there.length === 2 ? 'ok   ' : 'WRONG', id, there.map((s) => s.name).join(' and ') || 'no drawn picture is there')
  } catch (e) { console.log(`WRONG ${id}: ${String(e.message ?? e).slice(0, 300)}`) }
}

async function draw(base, drawn, out) {
  const pp = (await import('puppeteer-core')).default, index = json('public/rooms/index.json').rooms, rows = []; let wrong = 0; fs.mkdirSync(out, { recursive: true })
  for (const id of chosen()) {
    const list = path.join(drawn, id, 'shots.json'), shots = fs.existsSync(list) ? JSON.parse(fs.readFileSync(list, 'utf8')) : []; if (!shots.length || !index[id]) { wrong++; console.log(`WRONG ${id}: ${index[id] ? 'no drawn picture' : 'not packed'}`); continue }
    const b = await pp.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', headless: true, protocolTimeout: 600000, defaultViewport: { width: W, height: H, deviceScaleFactor: 1 }, args: ['--mute-audio', '--no-sandbox', '--ignore-gpu-blocklist', '--disable-gpu-watchdog', `--use-angle=${process.platform === 'darwin' ? 'metal' : 'default'}`] })
    try {
      const p = await b.newPage(); p.on('pageerror', (e) => { wrong++; console.log(`WRONG ${id}: ${String(e.message ?? e).slice(0, 300)}`) })
      await p.goto(`${base}/gallery?lang=en&noanalytics&nolive&quality=high&autostart&noarrival&hour=day&room=link`, { waitUntil: 'domcontentloaded', timeout: 120000 }); await p.waitForFunction(() => ['entered', 'walk'].includes(window.__museum?.store.getState().phase), { timeout: 420000, polling: 500 })
      await p.addStyleTag({ content: 'body *:not(:has(canvas)):not(canvas) { visibility: hidden !important }' })
      for (const s of shots) {
        const c = cameraOf(s, index[id].hull?.axis), up = (2 * Math.atan(Math.tan((c.fov * Math.PI) / 360) / (W / H)) * 180) / Math.PI
        await p.evaluate((c, up, id) => {
          const e = window.__museum.engine, yaw = (Math.atan2(c.at[0] - c.eye[0], c.eye[2] - c.at[2]) * 180) / Math.PI; e.rig = null; e.teleport(c.eye[0], c.eye[2], yaw, 0, c.eye[1] - 1.62); e.fov = up
          if (id === 'crown') { const g = e.gong; g.at = g.to = g.stops.length; g.y = g.dock; g.v = g.dy = g.gate = 0; g.state = 'open' }
          e.rig = () => { const q = e.camera; /* Under a rig nobody passes the angle on to the camera: only the visitor does. */ if (q.fov !== up) { q.fov = up; q.updateProjectionMatrix() } q.position.set(...c.eye); q.up.set(0, 1, 0); q.lookAt(...c.at); q.updateMatrixWorld() }
        }, c, up, id); await wait(1500)
        const rest = await p.waitForFunction((id) => { const e = window.__museum?.engine; return e?.house.suites.some((q) => q.id === id && q.state === 'here') && e.house.idle && e.works.idle && e.whole && e.post.fade >= 1 && e.post.shut >= 1 }, { timeout: 200000, polling: 500 }, id).then(() => true, () => false); await wait(2500)
        const ours = path.join(out, `${id}-${s.name}.png`); await p.screenshot({ path: ours }); const a = await measure(path.join(drawn, id, `${s.name}.png`)), m = await measure(ours); if (!rest) wrong++
        rows.push({ id, name: s.name, drawn: path.join(drawn, id, `${s.name}.png`), ours, a, m, rest, off: apart(a, m), anew: fs.existsSync(new URL(`scripts/rooms/beams/${id}-${json('scripts/deploy/sources.json').rooms[id].bake}.json`, ROOT)) })
        console.log(rest ? 'ok   ' : 'WRONG', `${id}-${s.name}`, `median ${a.median} drawn, ${m.median} engine; burnt ${a.burnt.toFixed(1)} % drawn, ${m.burnt.toFixed(1)} % engine; ${apart(a, m).toFixed(0)} of 255 apart${rest ? '' : ' (not at rest)'}`)
      }
    } catch (e) { wrong++; console.log(`WRONG ${id}: ${String(e.message ?? e).slice(0, 300)}`) } finally { await b.close().catch(() => {}) }
  }
  const w = 800, h = 450, row = h + 30, ids = [...new Set(rows.map((r) => r.id))], parts = [], line = (t) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="30"><text x="6" y="20" font-family="Helvetica, Arial, sans-serif" font-size="16">${t}</text></svg>`)
  for (const [j, id] of ids.entries()) for (const [k, r] of rows.filter((q) => q.id === id).entries()) {
    const top = j * row, left = k * 2 * w, say = (m) => `median ${m.median}, burnt ${m.burnt.toFixed(1)} %`
    parts.push({ input: await sharp(r.drawn).resize(w, h, { fit: 'fill' }).toBuffer(), left, top }, { input: await sharp(r.ours).resize(w, h, { fit: 'fill' }).toBuffer(), left: left + w, top }, { input: line(`${id} ${r.name}, drawn: ${say(r.a)}${r.anew ? ' (its lamps were listed anew since)' : ''}`), left, top: top + h }, { input: line(`engine: ${say(r.m)}; ${r.off.toFixed(0)} apart${r.rest ? '' : ' (not at rest)'}`), left: left + w, top: top + h })
  }
  if (ids.length) await sharp({ create: { width: w * 4, height: ids.length * row, channels: 3, background: '#fff' } }).composite(parts).jpeg({ quality: 86 }).toFile(path.join(out, 'beside.jpg'))
  if (wrong) { console.error(`${wrong} wrong`); process.exitCode = 1 } else console.log('all right')
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [what, ...rest] = process.argv.slice(2)
  if (what === 'fetch' && rest[0]) { fs.mkdirSync(rest[0], { recursive: true }); await fetchDrawn(rest[0]) } else if (what === 'draw' && rest.length === 3) await draw(...rest); else { console.error('beside.mjs fetch <drawn> | draw <address> <drawn> <out>'); process.exitCode = 1 }
}
