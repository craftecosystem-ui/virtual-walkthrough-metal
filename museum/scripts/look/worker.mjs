/**
 * The worker that reckons the light of the lamps, as the build made it, in a real browser: it has to say that it runs, and its answer has to be the page's own, number for number.
 * No unit test sees this: the build writes `typeof window` as "object" into every script, and three.js stopped the worker at its first line. The first room stood black for a minute.
 *   npx tsx scripts/look/worker.mjs [address of the built site]
 */
import assert from 'node:assert/strict'
import * as THREE from 'three'
import puppeteer from 'puppeteer-core'
import { gridOf } from '../../src/metal/engine/beams.ts'

const site = process.argv[2] ?? 'http://localhost:3000', beams = Array.from({ length: 12 }, (_, i) => ({ at: [i % 4, 3, i / 3], to: [i % 3, 0, i / 4], power: [90, 60, 30], ...(i % 3 ? { cone: 30 + i, blend: 0.4 } : { size: [2, 0.2], spread: 60 + i }) })), min = [0, 0, 0], max = [6, 3, 5]
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--mute-audio', '--ignore-gpu-blocklist', ...(process.platform === 'linux' ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [])] })
try {
  const p = await b.newPage(); p.on('pageerror', (x) => { process.exitCode = 1; console.log('WRONG page:', String(x.message ?? x).slice(0, 300)) })
  await p.evaluateOnNewDocument(() => { const Own = window.Worker; window.workers = []; window.Worker = class extends Own { constructor(u, o) { super(u, o); const q = { u: String(u), w: this, up: false }; window.workers.push(q); this.addEventListener('message', ({ data }) => { if (data?.up === true && Object.keys(data).length === 1) q.up = true }) } } })
  await p.goto(`${site}/gallery?lang=en&noanalytics&nolive&quality=low&autostart&noarrival`, { waitUntil: 'domcontentloaded' })
  const up = await p.waitForFunction(() => window.workers.some((q) => q.up), { timeout: 60000 }).then(() => true, () => false); console.log('workers:', JSON.stringify(await p.evaluate(() => window.workers.map(({ u, up }) => [u.slice(0, 160), up])))); assert.ok(up, 'the worker does not run in the built site')
  const said = await p.evaluate(async (q) => { const { w } = window.workers.find((k) => k.up); return await new Promise((done) => { const t0 = performance.now(); setTimeout(() => done(null), 30000); w.addEventListener('message', ({ data }) => { if (data?.n === q.n) done({ ms: Math.round(performance.now() - t0), size: data.made?.size, low: data.made?.low, per: data.made?.per, vector: [...(data.made?.vector ?? [])], colour: [...(data.made?.colour ?? [])] }) }); w.postMessage(q) }) }, { n: 1e6, beams, min, max })
  assert.ok(said, 'the worker runs and does not answer'); const own = gridOf(beams, new THREE.Box3(new THREE.Vector3(...min), new THREE.Vector3(...max))); assert.deepEqual(said.vector, [...own.vector.image.data]); assert.deepEqual(said.colour, [...own.colour.image.data]); assert.deepEqual([said.low, said.per], [own.low.toArray(), own.per.toArray()]); assert.ok(said.vector.some((v) => v)); console.log(`the worker runs, and its ${said.vector.length} numbers are the page's own (${said.ms} ms)`)
} finally { await b.close() }
