/**
 * A store on this machine in place of the real one, on an address of its own, so that a built site takes its rooms and works by the same way as the live one:
 *   node scripts/look/store.mjs <folder> <port>
 * The folder is laid as for scripts/deploy/pieces.mjs send: rooms/, skins/, pieces/. It says of every release that it is there; /asked tells what was fetched, and forgets it.
 */
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { pipeline } from 'node:stream'
import { here } from '../deploy/near.mjs'
import { release } from '../deploy/pieces.mjs'

const [folder, port] = process.argv.slice(2), root = path.resolve(folder), read = (f) => JSON.parse(fs.readFileSync(f, 'utf8')), r = release(read('public/rooms/index.json'), read('scripts/deploy/works.json')); let asked = []
const n = here(), near = `/metal/near/${n.name}/`, told = JSON.stringify(Object.fromEntries([...n.sums, ...n.glbs.map((f) => [f, f.split('.').at(-2)])].map(([f, sha]) => [f, { sha }]))) // the shapes and the site's own files lie here too, unpacked: the museum does not ask how they come
http.createServer((q, a) => {
  const u = decodeURIComponent(q.url.split('?')[0]), open = { 'access-control-allow-origin': '*', 'cache-control': 'public, max-age=31536000, immutable', 'accept-ranges': 'bytes' }
  if (u === '/asked') { a.writeHead(200, { ...open, 'cache-control': 'no-store' }); a.end(JSON.stringify(asked)); asked = []; return }
  if (u === `/metal/complete/${r.name}.txt`) { a.writeHead(200, open); return a.end(String(r.count)) }
  if (u === `${near}complete.json`) { a.writeHead(200, open); return a.end(told) }
  const site = u.startsWith(near) && n.files.get(u.slice(near.length)), at = u.startsWith('/metal/files/') ? u.slice(13) : u.startsWith(`/metal/works/${r.set}/`) ? `pieces/${u.slice(r.set.length + 14)}` : u.startsWith(near) ? u.slice(near.length) : null, f = site ? path.resolve(site) : at && path.join(root, at)
  if (!f || !(site || f.startsWith(root + path.sep)) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { asked.push([u, 404, 0]); a.writeHead(404, open); return a.end() }
  const size = fs.statSync(f).size, part = /^bytes=(\d+)-(\d*)$/.exec(q.headers.range ?? ''), from = part ? Number(part[1]) : 0, to = part?.[2] ? Math.min(size - 1, Number(part[2])) : size - 1; asked.push([`/${at}`, part ? 206 : 200, to - from + 1])
  a.writeHead(part ? 206 : 200, { ...open, 'content-type': f.endsWith('.glb') ? 'model/gltf-binary' : 'application/octet-stream', 'content-length': to - from + 1, ...(part && { 'content-range': `bytes ${from}-${to}/${size}` }) })
  // a page that gives up a file closes it here too, and a file that cannot be read ends this answer, never the store
  pipeline(fs.createReadStream(f, { start: from, end: to }), a, (e) => { if (e && e.code !== 'ERR_STREAM_PREMATURE_CLOSE') console.log(`${new Date().toISOString()} /${at} ${e.code ?? e}`) })
}).listen(Number(port), () => console.log(`a store with release ${r.name} on ${port}`))
