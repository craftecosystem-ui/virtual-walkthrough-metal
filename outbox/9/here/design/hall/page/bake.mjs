const METAL_ = process.env.METAL ??= decodeURIComponent(new URL('../../../', import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1').replace(/\/$/, '')
import fs from 'node:fs';
import { serve, chrome, sharp } from './page.mjs';
const HERE = `${METAL_}/design/hall/page`, D = HERE + '/data';
const want = process.argv.slice(2);
const { server, url } = await serve('bake');
const { browser, page } = await chrome(['--use-adapter-luid=0,64066']);
await page.goto(url);
await page.waitForFunction('window.bake?.ready', { timeout: 60000 });
const all = fs.existsSync(D + '/caps.json') ? JSON.parse(fs.readFileSync(D + '/caps.json', 'utf8')) : {};
if (want.includes('caps')) {
  for (const c of JSON.parse(fs.readFileSync(D + '/raw/list.json', 'utf8'))) {
    const t = Date.now(), e = await page.evaluate((c) => window.bake.capture(c), c);
    all[c.name] = { size: c.size, farSize: c.farSize, at: c.at };
    fs.writeFileSync(D + '/caps.json', JSON.stringify(all));
    fs.rmSync(`${D}/raw/${c.name}.f16`); fs.rmSync(`${D}/raw/${c.name}.far.f16`);
    console.log('cap', c.name, c.size, 'error', e, ((Date.now() - t) / 1000).toFixed(1), 's');
  }
  fs.writeFileSync(D + '/raw/list.json', '[]');
}
if (want.includes('works')) {
  const only = want.filter((k) => /^[0-9a-f]{8}$/.test(k));
  for (const j of JSON.parse(fs.readFileSync(D + '/work-jobs.json', 'utf8'))) {
    if (only.length && !only.includes(j.key)) continue;
    const t = Date.now(), r = await page.evaluate((j) => window.bake.work(j), j);
    for (const f of fs.readdirSync(D)) {
      const m = new RegExp(`^(vis-${j.key}-\\d+-\\d+)\\.(\\d+)\\.raw$`).exec(f);
      if (m) { const b = fs.readFileSync(`${D}/${f}`); await sharp(b, { raw: { width: +m[2], height: +m[2], channels: 4 } }).flip().png({ compressionLevel: 3 }).toFile(`${D}/${m[1]}.png`); fs.rmSync(`${D}/${f}`); }
    }
    console.log('work', JSON.stringify(r), ((Date.now() - t) / 1000).toFixed(1), 's');
  }
}
await browser.close();
server.close();
