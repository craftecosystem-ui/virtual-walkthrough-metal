import fs from 'node:fs';
import { serve, chrome } from './page.mjs';
const jobs = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), flags = process.argv.slice(3).filter((f) => f.startsWith('--')), q = process.argv.slice(3).find((f) => !f.startsWith('--')) ?? '';
const { server, url } = await serve('hall');
const { browser, page } = await chrome(flags.length ? flags : ['--use-adapter-luid=0,64066']);
const t = Date.now();
await page.goto(url + '?' + q);
await page.waitForFunction('window.hall?.ready||window.hall?.failed', { timeout: 900000 });
console.log('ready after', ((Date.now() - t) / 1000).toFixed(1), 's');
if (!(await page.evaluate('window.hall.failed'))) for (const j of jobs) {
  if (j.measure) { console.log('measure', j.name, (await page.evaluate((j) => window.hall.measure(j, j.measure), j)).toFixed(2), 'ms'); continue; }
  const e = await page.evaluate((j) => window.hall.still(j), j);
  console.log('still', j.name, e ? 'GL error ' + e : '');
}
await browser.close();
server.close();
