import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import vm from 'node:vm'
import { bytes, Lost } from '../../src/metal/engine/again'

const HERE = 'https://museum.example.org', MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15'
const IPAD_CHROME = 'Mozilla/5.0 (iPad; CPU OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/143.0 Mobile/15E148 Safari/604.1'
const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36', FIREFOX = 'Mozilla/5.0 (X11; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0'
const LARGE = ['/rooms/crown/light.3a118901.ktx2', '/rooms/crown/room.08b32033.glb', '/rooms/index.json', '/skins/bidri-colour-step2.f251a020.skin', '/pieces/bidri-1.far.glb'], USUAL = ['/_next/static/a.js', '/api/content', '/audio/a.mp3']
function worker(userAgent: string) {
  const heard: Record<string, (e: unknown) => void> = {}, c = { match: async () => undefined, put: async () => {}, keys: async () => [] }
  vm.runInNewContext(fs.readFileSync('public/sw.js', 'utf8'), { self: { navigator: { userAgent }, addEventListener: (k: string, f: (e: unknown) => void) => { heard[k] = f }, location: { origin: HERE }, clients: { claim: async () => {} } }, URL, caches: { open: async () => c, keys: async () => [] }, fetch: async () => new Response(''), console })
  const takes = (path: string, o: object = {}) => { let t = false; heard.fetch({ request: { method: 'GET', url: HERE + path, mode: 'cors', destination: '', cache: 'default', headers: new Headers(), ...o }, respondWith: (p: Promise<unknown>) => { t = true; void p.catch?.(() => {}) }, waitUntil() {} }); return t }
  return { takes }
}
test('works, rooms and skins do not go through the worker, in no browser; the pages and the program do', () => {
  for (const who of [MAC, IPAD_CHROME, CHROME, FIREFOX]) { const w = worker(who); for (const p of LARGE) assert.equal(w.takes(p), false, p); for (const p of USUAL) assert.equal(w.takes(p), true, p); assert.equal(w.takes('/gallery', { mode: 'navigate' }), true) }
})
test('the office behind the same address is left alone', () => { for (const p of ['/sutradhar', '/sutradhar/a.js']) assert.equal(worker(CHROME).takes(p), false, p) })
test('what is asked for again goes past the worker in every browser', () => { for (const who of [MAC, CHROME, FIREFOX]) for (const p of [...LARGE, ...USUAL]) assert.equal(worker(who).takes(p, { cache: 'reload' }), false, p) })

test('only the first question goes the usual way', async () => {
  const how: unknown[] = [], get = (async (_: string, o: RequestInit) => { how.push(o.cache); if (how.length < 3) throw new TypeError('Service Worker context closed'); return new Response('a') }) as unknown as typeof fetch
  await bytes('/a', { get, pauses: [1, 1, 1] }); assert.deepEqual(how, [undefined, 'reload', 'reload'])
})
test('a model whose end is missing is lost, though it came packed and nothing else says so', async () => {
  const glb = new Uint8Array(64), v = new DataView(glb.buffer); v.setUint32(0, 0x46546c67, true); v.setUint32(4, 2, true); v.setUint32(8, 64, true)
  const send = (n: number) => new Response(glb.slice(0, n), { headers: { 'content-encoding': 'br', 'content-length': '20' } }); let k = 0
  assert.equal((await bytes('/a.glb', { get: (async () => send(k++ ? 64 : 40)) as unknown as typeof fetch, pauses: [1] })).byteLength, 64); assert.equal(k, 2)
  await assert.rejects(bytes('/a.glb', { get: (async () => send(40)) as unknown as typeof fetch, pauses: [1] }), (e: Lost) => e.passing)
})
