import assert from 'node:assert/strict'
import { execFile, spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import { createRequire } from 'node:module'
import type { AddressInfo } from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { faults, ownCopy, placeOf, refused, release, unbaked, type Works } from '../../scripts/deploy/pieces.mjs'

const SCRIPT = path.resolve('scripts/deploy/pieces.mjs'), sha = (b: Buffer | string) => createHash('sha256').update(b).digest('hex')
const glb = (word: string) => { const b = Buffer.alloc(24); b.write('glTF'); b.writeUInt32LE(2, 4); b.writeUInt32LE(24, 8); b.write(word, 12); return b }

/** A small museum: one room with one skin, and one work in two steps. */
function museum(word = 'one', skin = Buffer.from('skin')) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'store-')), put = (f: string, b: Buffer) => { const at = path.join(dir, 'delivery', f); fs.mkdirSync(path.dirname(at), { recursive: true }); fs.writeFileSync(at, b) }
  const room = glb(word), url = `/rooms/copper/room.${sha(room).slice(0, 8)}.glb`, own = `/skins/copper-low.${sha(skin).slice(0, 8)}.skin`, works: Works = { files: { 'a.1987.far.glb': sha(glb('far')), 'a.glb': sha(glb('near')) } }, index = { rooms: { copper: { glb: url, skins: { low: 'low' } } }, skins: { low: { files: { colour: { steps: [[0, own]] } } } } }
  put(url, room); put(own, skin); put('pieces/a.1987.far.glb', glb('far')); put('pieces/a.glb', glb('near'))
  for (const [f, v] of [['public/rooms/index.json', index], ['scripts/deploy/works.json', works], ['scripts/deploy/sources.json', { rooms: index.rooms }]] as const) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), JSON.stringify(v)) }
  return { dir, delivery: path.join(dir, 'delivery'), index, works, r: release(index, works), away: () => fs.rmSync(dir, { recursive: true, force: true }) }
}
const run = (dir: string, env: Record<string, string>, ...a: string[]) => new Promise<{ code: number; said: string }>((f) => execFile(process.execPath, [SCRIPT, ...a], { cwd: dir, env: { ...process.env, S3_PREFIX: 'metal/', DELIVERY: '', S3_BUCKET: '', S3_PUBLIC_BASE_URL: '', ...env } }, (e, out, err) => f({ code: e ? Number(e.code) : 0, said: out + err })))

test('a room without a bake in the list is not open to visitors', () => assert.deepEqual(unbaked({ rooms: { copper: {}, crown: {} } }, { copper: { bake: 'a1adaa4' } }), ['crown']))
test('a release is known by its rooms and its works, and by nothing else', () => {
  const m = museum(), other = museum('two'); try {
    assert.equal(m.r.count, 4); assert.match(m.r.name, /^[0-9a-f]{12}$/); assert.notEqual(m.r.name, other.r.name); assert.equal(m.r.set, other.r.set); assert.equal(release(m.index, { files: { 'a.glb': m.works.files['a.glb'], 'a.1987.far.glb': m.works.files['a.1987.far.glb'] }, missing: [{ id: 'z' }] }).name, m.r.name)
    assert.equal(placeOf('rooms/copper/x.glb', 's'), 'files/rooms/copper/x.glb'); assert.equal(placeOf('pieces/a.glb', 's'), 'works/s/a.glb')
  } finally { m.away(); other.away() }
})
test('only the files of the release are sent, and each only as it was packed', () => {
  const m = museum(); try {
    assert.deepEqual(faults(m.delivery, m.r, m.works), []); fs.writeFileSync(path.join(m.delivery, 'skins/more.skin'), 'x'); fs.writeFileSync(path.join(m.delivery, 'pieces/a.glb'), glb('other')); fs.rmSync(path.join(m.delivery, 'pieces/a.1987.far.glb')); const said = faults(m.delivery, m.r, m.works).join('\n')
    assert.match(said, /more\.skin belongs to no room/); assert.match(said, /a\.glb is another file/); assert.match(said, /a\.1987\.far\.glb is not there/)
  } finally { m.away() }
})
test('no command but a copy of new files into metal/ gets through', () => {
  const to = 's3://b/metal/files/rooms', ok = ['--no-overwrite']; for (const a of [['cp', 'x', to, ...ok], ['cp', 'x', 's3://b/metal/files/skins', ...ok], ['cp', 'x', 's3://b/metal/works/0123456789ab', ...ok], ['cp', 'x', 's3://b/metal/complete/0123456789ab.txt', ...ok]]) assert.equal(refused(a), '')
  for (const a of [['rm', to], ['mv', 'x', to, ...ok], ['sync', 'x', to, '--delete'], ['cp', 's3://b/x', to, ...ok], ['cp', 'x', to], ['cp', 'x', to, ...ok, '--acl', 'public-read'], ...['stone/files/rooms', 'clay/files/rooms', 'files/rooms', '', 'metal', 'metals/files/rooms', 'metal/files', 'metal/files/rooms/../../../stone', 'metal/uploads', 'stone/metal/files/rooms'].map((k) => ['cp', 'x', `s3://b/${k}`, ...ok])]) assert.notEqual(refused(a), '', a.join(' '))
})
test('a work that lies in no archive is sent in a way the guard lets through, and alone', () => {
  const [from, to, flags] = ownCopy('own', '02ec408b.glb', 'b', '0123456789ab'); assert.equal(refused(['cp', from, to, ...flags, '--no-overwrite']), ''); assert.deepEqual(flags.slice(0, 5), ['--recursive', '--exclude', '*', '--include', '02ec408b.glb'])
})
test('a build asks the store for its own release, and stops when it is not there', async () => {
  const m = museum(), asked: string[] = []; let answer = { status: 200, body: '4\n' }; const cdn = http.createServer((q, r) => { asked.push(q.url ?? ''); r.statusCode = answer.status; r.end(answer.body) }); await new Promise<void>((f) => cdn.listen(0, '127.0.0.1', f)); const env = { S3_PUBLIC_BASE_URL: `http://127.0.0.1:${(cdn.address() as AddressInfo).port}/` }, out = path.join(m.dir, 'assets.json')
  try {
    const good = await run(m.dir, env, 'build'); assert.equal(good.code, 0, good.said); assert.deepEqual(asked, [`/metal/complete/${m.r.name}.txt`]); const a = JSON.parse(fs.readFileSync(out, 'utf8')) as Record<string, string>; assert.match(a.files, /\/metal\/files$/); assert.ok(a.works.endsWith(`/metal/works/${m.r.set}`)); fs.rmSync(out)
    for (const [next, why] of [[{ status: 404, body: '' }, /answers 404/], [{ status: 200, body: '3' }, /counts 3 files, this commit asks for 4/], [{ status: 503, body: '' }, /answers 503/]] as const) { answer = next; const r = await run(m.dir, env, 'build'); assert.equal(r.code, 1); assert.match(r.said, /STOPPED/); assert.match(r.said, why); assert.ok(!fs.existsSync(out)) }
    const inside = await run(m.dir, { ...env, DELIVERY: 'inside' }, 'build'); assert.equal(inside.code, 0, inside.said); assert.ok(!fs.existsSync(out)); assert.match((await run(m.dir, {}, 'build')).said, /S3_PUBLIC_BASE_URL is not set/)
  } finally { cdn.close(); m.away() }
})

const AWS = spawnSync('aws', ['--version']).status === 0
/** What a stand-in of the bucket was asked: names it wrote, names it refused because they are taken, and what happens at each part of a large file. */
interface Seen { wrote: string[]; taken: string[]; part?: (held: Map<string, Buffer>) => void }
/** What lies in a body that comes in signed pieces. */
function plain(b: Buffer, q: http.IncomingMessage) {
  if (!/aws-chunked/.test(String(q.headers['content-encoding'])) && !/STREAMING/.test(String(q.headers['x-amz-content-sha256']))) return b
  const out: Buffer[] = []; for (let k = 0; ; ) { const at = b.indexOf('\r\n', k), n = parseInt(b.toString('latin1', k, at), 16); if (!n) return Buffer.concat(out); out.push(b.subarray(at + 2, at + 2 + n)); k = at + 4 + n }
}
/** A bucket on this machine that, like the real one, refuses a name that is taken when it is asked to, at the end of a file in parts as well. A file is there only when it is whole. */
async function standIn(held: Map<string, Buffer>, seen: Seen = { wrote: [], taken: [] }) {
  const parts = new Map<string, Buffer>(), s3 = http.createServer((q, r) => { const all: Buffer[] = []; q.on('error', () => {}); q.on('data', (b: Buffer) => all.push(b)); q.on('end', () => {
    const u = new URL(q.url ?? '', 'http://s'), p = decodeURIComponent(u.pathname); if (p.startsWith('/cdn/')) { const b = held.get(p.slice(5)); r.statusCode = b ? 200 : 404; if (b) r.setHeader('content-length', b.length); return r.end(q.method === 'HEAD' ? undefined : b) }
    const k = p.replace(/^\/b\//, ''), no = u.searchParams.get('partNumber'), id = u.searchParams.get('uploadId'), xml = (t: string, status = 200) => { r.statusCode = status; r.setHeader('content-type', 'application/xml'); r.end(`<?xml version="1.0"?>${t}`) }
    const keep = (b: Buffer) => { if (q.headers['if-none-match'] === '*' && held.has(k)) { seen.taken.push(k); xml('<Error><Code>PreconditionFailed</Code><Message>taken</Message></Error>', 412); return false } held.set(k, b); seen.wrote.push(k); return true }
    if (q.method === 'POST' && u.searchParams.has('uploads')) return xml(`<InitiateMultipartUploadResult><Bucket>b</Bucket><Key>${k}</Key><UploadId>${parts.size}-${Date.now()}</UploadId></InitiateMultipartUploadResult>`)
    if (q.method === 'PUT' && id) { parts.set(`${id} ${no}`, Buffer.from(plain(Buffer.concat(all), q))); seen.part?.(held); r.setHeader('ETag', `"${no}"`); return r.end() }
    if (q.method === 'POST' && id) { const own = [...parts].filter(([n]) => n.startsWith(`${id} `)).sort(([a], [b]) => Number(a.split(' ')[1]) - Number(b.split(' ')[1])).map(([, b]) => b); if (keep(Buffer.concat(own))) xml(`<CompleteMultipartUploadResult><Bucket>b</Bucket><Key>${k}</Key><ETag>"e"</ETag></CompleteMultipartUploadResult>`); return }
    if (q.method === 'DELETE' && id) { r.statusCode = 204; return r.end() }
    if (q.method !== 'PUT') { r.statusCode = 405; return r.end() }
    if (keep(Buffer.from(plain(Buffer.concat(all), q)))) { r.setHeader('ETag', '"e"'); r.end() }
  }) })
  await new Promise<void>((f) => s3.listen(0, '127.0.0.1', f)); const at = `http://127.0.0.1:${(s3.address() as AddressInfo).port}`
  return { close: () => { s3.closeAllConnections(); s3.close() }, env: { AWS_ENDPOINT_URL: at, AWS_ACCESS_KEY_ID: 'x', AWS_SECRET_ACCESS_KEY: 'x', AWS_REGION: 'us-east-1', AWS_EC2_METADATA_DISABLED: 'true', S3_BUCKET: 'b', S3_PUBLIC_BASE_URL: `${at}/cdn` } }
}
/** The real copies against the stand-in. */
async function bucket(m: ReturnType<typeof museum>, held: Map<string, Buffer>, more: Record<string, string> = {}, ...args: string[]) { const s = await standIn(held); try { return await run(m.dir, { ...s.env, ...more }, 'send', m.delivery, ...args) } finally { s.close() } }
test('two versions lie side by side in the store, and what was there stays as it was', { skip: AWS ? false : 'no aws command here' }, async () => {
  const a = museum(), b = museum('two'), held = new Map<string, Buffer>([['stone/x', Buffer.from('stone')]]); try {
    const first = await bucket(a, held); assert.equal(first.code, 0, first.said); const before = new Map(held), second = await bucket(b, held); assert.equal(second.code, 0, second.said)
    for (const [k, v] of before) assert.deepEqual(held.get(k), v, k); for (const m of [a, b]) { assert.equal(String(held.get(`metal/complete/${m.r.name}.txt`)), '4'); for (const u of m.r.rooms) assert.ok(held.has(`metal/files${u}`), u) } assert.ok(held.has(`metal/works/${a.r.set}/a.glb`)); assert.equal(held.size, 1 + 4 + 1 + 1 + 1)
    assert.match((await bucket(a, held)).said, /already in the store/)
  } finally { a.away(); b.away() }
})
test('a file under the same name but of another size leaves the release unfinished; a wrong prefix and missing works send nothing', { skip: AWS ? false : 'no aws command here' }, async () => {
  const m = museum(), held = new Map([[`metal/files${m.r.rooms[0]}`, Buffer.from('short')]]); try {
    const r = await bucket(m, held); assert.notEqual(r.code, 0); assert.match(r.said, /stays unfinished/); assert.ok(![...held.keys()].some((k) => k.includes('complete')))
    const none = new Map<string, Buffer>(); for (const p of ['stone/', '', 'metal/../stone/', 'metal']) assert.notEqual((await bucket(m, none, { S3_PREFIX: p })).code, 0, p)
    fs.writeFileSync(path.join(m.dir, 'scripts/deploy/works.json'), JSON.stringify({ ...m.works, missing: [{ id: 'z' }] })); assert.match((await bucket(m, none)).said, /1 works of the collection are in no archive: z/); assert.equal(none.size, 0); assert.equal((await bucket(m, none, {}, '--incomplete')).code, 0)
  } finally { m.away() }
})
test('a run that was cut off in the middle of a large file is started again and ends green: what lies there is passed over and never written twice', { skip: AWS && process.platform !== 'win32' ? false : 'no aws command here, or no way to end it with all it started' }, async () => {
  const big = Buffer.alloc(20 * 1048576, 'metal'), m = museum('one', big), held = new Map<string, Buffer>(), seen: Seen = { wrote: [], taken: [] }, room = `metal/files${m.r.rooms.find((u) => u.startsWith('/rooms/'))}`, skin = `metal/files${m.r.rooms.find((u) => u.startsWith('/skins/'))}`, mark = `metal/complete/${m.r.name}.txt`, s = await standIn(held, seen); try {
    // the first run: ended from outside with everything it started, as when the time of the job is up, while the large file is on its way
    const how = await new Promise<string | null>((f) => { const c = spawn(process.execPath, [SCRIPT, 'send', m.delivery], { cwd: m.dir, detached: true, stdio: 'ignore', env: { ...process.env, S3_PREFIX: 'metal/', DELIVERY: '', ...s.env } }); seen.part = () => { seen.part = undefined; process.kill(-c.pid!, 'SIGKILL') }; c.on('exit', (_, signal) => f(signal)) })
    assert.equal(how, 'SIGKILL'); assert.ok(held.has(room), 'the room was there before'); assert.ok(!held.has(skin), 'half a file is no file'); assert.ok(!held.has(mark))
    const again = await run(m.dir, s.env, 'send', m.delivery); assert.equal(again.code, 0, again.said); assert.ok(seen.taken.includes(room), 'the room was offered again and passed over'); assert.equal(String(held.get(mark)), '4'); assert.ok(held.get(skin)!.equals(big))
    // all lies there and only the last word is missing: the large file too is passed over
    held.delete(mark); seen.taken.length = 0; const third = await run(m.dir, s.env, 'send', m.delivery); assert.equal(third.code, 0, third.said); assert.ok(seen.taken.includes(skin)); assert.equal(String(held.get(mark)), '4')
    for (const k of [room, skin, ...m.r.works.map((n) => `metal/works/${m.r.set}/${n}`)]) assert.equal(seen.wrote.filter((n) => n === k).length, 1, `${k} was written once`)
    // a name that is taken by another file of the same size is found out, and the release stays unfinished
    held.delete(mark); const other = Buffer.from(big); other[9] ^= 1; held.set(skin, other); const wrong = await run(m.dir, s.env, 'send', m.delivery); assert.notEqual(wrong.code, 0); assert.match(wrong.said, /another file than the one that was packed/); assert.ok(!held.has(mark)); assert.ok(held.get(skin)!.equals(other), 'and nothing is written over')
  } finally { s.close(); m.away() }
})
test('names with a hash lead to the store, the index of the rooms does not', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'config-')), was = process.cwd(); fs.writeFileSync(path.join(dir, 'assets.json'), JSON.stringify({ files: 'https://s/metal/files', works: 'https://s/metal/works/0' }))
  try {
    process.chdir(dir); const { default: c } = (await import('../../next.config')) as unknown as { default: { env: Record<string, string>; redirects(): Promise<{ source: string; destination: string }[]> } }, all = await c.redirects(); process.chdir(was)
    const { pathToRegexp, compile } = createRequire(import.meta.url)('next/dist/compiled/path-to-regexp') as { pathToRegexp: (s: string, k: { name: string }[]) => RegExp; compile: (s: string) => (v: object) => string }
    const to = (u: string) => { for (const { source, destination } of all) { const keys: { name: string }[] = [], hit = pathToRegexp(source, keys).exec(u); if (hit) return compile(destination.replace('https://s', ''))(Object.fromEntries(keys.map((k, i) => [k.name, k.name === 'path' ? hit[i + 1].split('/') : hit[i + 1]]))) } return null }
    assert.equal(to('/rooms/copper/light-north.0123abcd.part'), '/metal/files/rooms/copper/light-north.0123abcd.part'); assert.equal(to('/skins/copper-low-rm-step0.0123abcd.skin'), '/metal/files/skins/copper-low-rm-step0.0123abcd.skin'); assert.equal(to('/pieces/a.1987.far.glb'), '/metal/works/0/a.1987.far.glb'); assert.equal(to('/rooms/index.json'), null); assert.equal(to('/rooms/copper/x.glb'), null)
    // the page is told of the store, and has a second way to it through the site: rooms, skins and works of a set, and nothing else
    assert.deepEqual(JSON.parse(c.env.NEXT_PUBLIC_STORE), { files: 'https://s/metal/files', works: 'https://s/metal/works/0' })
    const way = (await (c as unknown as { rewrites(): Promise<{ afterFiles: { source: string; destination: string }[] }> }).rewrites()).afterFiles, through = (u: string) => { for (const { source, destination } of way) { const keys: { name: string }[] = [], hit = pathToRegexp(source, keys).exec(u); if (hit) return compile(destination.replace('https://s', ''))(Object.fromEntries(keys.map((k, n) => [k.name, hit[n + 1]]))) } return null }
    assert.equal(through('/through/files/rooms/copper/light-north.0123abcd.part'), '/metal/files/rooms/copper/light-north.0123abcd.part'); assert.equal(through('/through/files/skins/a.0123abcd.skin'), '/metal/files/skins/a.0123abcd.skin'); assert.equal(through('/through/works/0123456789ab/a.1987.far.glb'), '/metal/works/0123456789ab/a.1987.far.glb'); for (const u of ['/through/files/rooms/index.json', '/through/works/0123456789ab/x/a.glb', '/through/works/clay/a.glb', '/through/files/a.0123abcd.glb', '/through/near/x']) assert.equal(through(u), null, u)
  } finally { process.chdir(was); fs.rmSync(dir, { recursive: true, force: true }) }
})
