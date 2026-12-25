const METAL_ = process.env.METAL ??= decodeURIComponent(new URL('../../../', import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1').replace(/\/$/, '')
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const ROOT = `${METAL_}`, HERE = ROOT + '/design/hall/page';
const need = createRequire(ROOT + '/tools/sketch/package.json');
export const sharp = need('sharp');
const KINDS = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png' };
export async function build(entry) {
  const r = await need('esbuild').build({ entryPoints: [`${HERE}/src/${entry}.js`], bundle: true, write: false, format: 'esm', target: 'es2023', logLevel: 'warning' });
  return r.outputFiles[0].text;
}
export async function serve(entry) {
  const code = await build(entry);
  const server = http.createServer((q, s) => {
    const u = decodeURIComponent(q.url.split('?')[0]);
    if (q.method === 'POST' && u.startsWith('/save/')) {
      const f = path.join(HERE, u.startsWith('/save/still/') ? 'stills' : 'data', path.basename(u)), out = fs.createWriteStream(f);
      fs.mkdirSync(path.dirname(f), { recursive: true });
      q.pipe(out); out.on('finish', () => { s.writeHead(200); s.end('ok'); }); return;
    }
    if (u === '/') { s.writeHead(200, { 'content-type': 'text/html' }); s.end('<!DOCTYPE html><meta charset="utf-8"><style>html,body{margin:0;background:#000;overflow:hidden}canvas{display:block}</style><canvas id="c"></canvas><script type="module" src="/code.js"></script>'); return; }
    if (u === '/code.js') { s.writeHead(200, { 'content-type': 'text/javascript' }); s.end(code); return; }
    const f = path.normalize(path.join(HERE, u));
    if (!f.startsWith(path.normalize(HERE + '/data')) || !fs.existsSync(f)) { s.writeHead(404); s.end(); return; }
    s.writeHead(200, { 'content-type': KINDS[path.extname(f)] ?? 'application/octet-stream', 'content-length': fs.statSync(f).size });
    fs.createReadStream(f).pipe(s);
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  return { server, url: `http://127.0.0.1:${server.address().port}/` };
}
export async function chrome(flags = [], profile = 'profile') {
  if (os.freemem() < 3e9) { console.log('free memory', (os.freemem() / 1e9).toFixed(1), 'GB: not started'); process.exit(1); }
  const puppeteer = (await import(pathToFileURL(need.resolve('puppeteer-core')).href)).default;
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME, headless: true, userDataDir: `${HERE}/${profile}`, protocolTimeout: 1800000, args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--js-flags=--max-old-space-size=8192', ...flags] });
  const page = await browser.newPage(), said = new Set();
  page.on('console', (m) => { const t = m.text().slice(0, 1500); if (!said.has(t)) { said.add(t); console.log('  page:', t); } });
  page.on('pageerror', (e) => console.log('  error:', String(e.stack ?? e).slice(0, 1500)));
  return { browser, page };
}
