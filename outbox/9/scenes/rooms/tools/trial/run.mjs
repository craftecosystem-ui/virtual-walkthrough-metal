// node trial/run.mjs <METAL_OUT> <room> <folder of its maker> <out>: shows the room in Chrome without a window and keeps the pictures. For GitHub's machines.
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { stripTypeScriptTypes } from 'node:module'
import { fileURLToPath } from 'node:url'
const [work, room, maker, out] = process.argv.slice(2).map((p, i) => (i === 1 ? p : path.resolve(p))), here = path.dirname(fileURLToPath(import.meta.url)), LIMIT = 15 * 60e3
const roots = { trial: here, three: path.join(here, '../node_modules/three'), room: path.join(work, 'rooms', room), low: path.join(work, 'skins', room, 'low'), maker, keys: path.join(here, '../keys'), shapes: path.join(work, 'shapes', room), works: path.join(work, 'works') }
const kinds = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png' }
fs.mkdirSync(out, { recursive: true }); let end; const ended = new Promise((r) => { end = r })
const server = http.createServer((q, a) => {
  const [, top, ...rest] = decodeURIComponent(new URL(q.url, 'http://x').pathname).split('/'), name = rest.join('/')
  if (q.method === 'POST' && top === 'out') { const b = []; q.on('data', (d) => b.push(d)); q.on('end', () => { a.end(); const all = Buffer.concat(b); if (name === 'say') console.log(all.toString()); else if (name === 'done') end(all.toString()); else if (/^[a-z0-9-]+\.jpg$/.test(name)) fs.writeFileSync(path.join(out, name), all) }); return }
  const base = top === '' ? here : roots[top], f = top === '' ? path.join(here, 'index.html') : base && path.resolve(base, name)
  if (!f || !(f === base || f.startsWith(base + path.sep)) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { a.writeHead(404); a.end(); return }
  if (top === 'keys' && f.endsWith('.ts')) { const t = stripTypeScriptTypes(fs.readFileSync(f, 'utf8')); a.writeHead(200, { 'content-type': 'text/javascript', 'content-length': Buffer.byteLength(t) }); a.end(q.method === 'HEAD' ? '' : t); return }
  a.writeHead(200, { 'content-type': kinds[path.extname(f)] ?? 'application/octet-stream', 'content-length': fs.statSync(f).size }); if (q.method === 'HEAD') a.end(); else fs.createReadStream(f).pipe(a)
}).listen(0, '127.0.0.1', () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'trial-')), words = []
  const c = spawn(process.env.CHROME ?? 'google-chrome', ['--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-first-run', '--disable-background-timer-throttling', '--enable-logging=stderr', `--user-data-dir=${home}`, `http://127.0.0.1:${server.address().port}/`], { stdio: ['ignore', 'ignore', 'pipe'] })
  c.stderr.on('data', (d) => { for (const l of d.toString().split('\n')) if (/CONSOLE|FATAL|sandbox/i.test(l)) words.push(l.slice(0, 400)) })
  c.on('error', (e) => end(`no browser: ${e.message}`)); c.on('exit', (k) => end(`the browser ended by itself (${k})`))
  const late = setTimeout(() => end('it took too long'), LIMIT)
  ended.then((how) => { clearTimeout(late); console.log([...new Set(words)].slice(0, 12).join('\n')); console.log(`trial of ${room}: ${how}`); c.removeAllListeners('exit'); c.kill(); server.close(); server.closeAllConnections(); process.exit(how === 'good' ? 0 : 1) })
})
