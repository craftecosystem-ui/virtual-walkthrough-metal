/** Writes docs/architecture: the drawings from ./out beside one page that holds everything it shows. First draw them (section, sheets, map), then: node ../outbox/9/design/page.mjs, from museum/, where sharp and the letters lie. */
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { HOLD, STANDS } from './live.mjs'
const HERE = path.dirname(fileURLToPath(import.meta.url)), TO = path.resolve(HERE, '../../../docs/architecture'), need = createRequire(path.join(process.cwd(), 'package.json')), sharp = (await import(pathToFileURL(need.resolve('sharp')).href)).default
const SHEETS = { section: 'section', 'cross-section': 'cross-section', 'level-lowest': 'plan', rings: 'levels', crown: 'dancer', map: 'map' }, pic = {}
fs.mkdirSync(TO, { recursive: true }); for (const id of ['house', 'market', 'field', 'voice', 'body', 'sky', 'lamp', 'fire']) for (const e of ['svg', 'png']) fs.copyFileSync(path.join(HERE, 'out', `ring-${id}.${e}`), path.join(TO, `level-${id}.${e}`))
for (const [from, to] of Object.entries(SHEETS)) { for (const e of ['svg', 'png']) fs.copyFileSync(path.join(HERE, 'out', `${from}.${e}`), path.join(TO, `${to}.${e}`)); const { data, info } = await sharp(path.join(HERE, 'out', `${from}.png`)).resize({ width: 1800 }).webp({ quality: 82 }).toBuffer({ resolveWithObject: true }); pic[to] = { src: `data:image/webp;base64,${data.toString('base64')}`, w: info.width, h: info.height } }
await sharp(path.join(HERE, 'out/level-lowest.png')).resize({ width: 1400 }).jpeg({ quality: 82, mozjpeg: true }).toFile(path.resolve(TO, '../images/level-lowest.jpg')); await sharp(path.join(HERE, 'out/section.png')).resize({ width: 1800 }).jpeg({ quality: 82, mozjpeg: true }).toFile(path.resolve(TO, '../images/section.jpg')); await sharp(path.join(HERE, 'out/cross-section.png')).resize({ width: 1600 }).jpeg({ quality: 82, mozjpeg: true }).toFile(path.resolve(TO, '../images/cross-section.jpg')); await sharp(path.join(HERE, 'out/rings.png')).resize({ width: 1600 }).jpeg({ quality: 82, mozjpeg: true }).toFile(path.resolve(TO, '../images/levels.jpg'))
const letters = fs.readFileSync(path.join(process.cwd(), 'node_modules/@fontsource/marcellus/files/marcellus-latin-400-normal.woff2')).toString('base64'), n = (id) => STANDS.filter((s) => s.level === id).length, hold = STANDS.filter((s) => s.room.startsWith('hold-')).length
const LEVELS = [['The Dancer', '+64.8', 'crown', 'The crown hall: eight leaves of eight metals round one figure'], ['7 Lamp', '+56.0', 'lamp', 'Worship'], ['6 Sky', '+46.4', 'sky', 'Sky and time'], ['5 Body', '+40.4', 'body', 'Adornment'], ['4 Voice', '+29.8', 'voice', 'Music'], ['3 Field', '+20.8', 'field', 'Arms'], ['2 Market', '+15.4', 'market', 'Trade and weights'], ['The Lip', '+15.4', 'lip', 'A round above the clouds, with a bazaar and a carillon'], ['1 House', '+8.6', 'house', 'Table and house'], ['The Round', '0', 'mouth', 'Arrival, the eight bells and The Hold'], ['The Fire', '−9.0', 'fire', 'Where metal is melted and worked']]
const show = (id, alt, wide) => `<figure><div class="pic${wide ? ' wide' : ''}"${wide ? ` tabindex="0" role="group" aria-label="Drawing, can be moved sideways"` : ''}><img src="${pic[id].src}" width="${pic[id].w}" height="${pic[id].h}" alt="${alt}"></div><figcaption>${wide ? '<span class="slide">Slide the drawing sideways to see all of it.</span> ' : ''}Open it large: <a href="${id}.svg">SVG</a>, <a href="${id}.png">PNG</a></figcaption></figure>`
fs.writeFileSync(path.join(TO, 'index.html'), `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>The Great Bell: plan and levels</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
@font-face{font-family:Marcellus;src:url(data:font/woff2;base64,${letters}) format('woff2')}
:root{color-scheme:dark;--night:#131c2e;--deep:#0c1424;--ink:#f3e3c3;--soft:#d9c49c;--gold:#e3b866;--line:#4a4238}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--night);color:var(--ink);font:17px/1.6 'Palatino Linotype',Palatino,'Book Antiqua',Georgia,serif}
section{padding:clamp(36px,5vw,76px) max(5vw,18px)}section>*{max-width:1240px;margin-inline:auto}section:nth-child(even){background:var(--deep)}
h1,h2{font-family:Marcellus,Georgia,serif;font-weight:400;line-height:1.1;margin:0 auto 14px;text-wrap:balance}h1{font-size:clamp(36px,5.4vw,64px)}h2{font-size:clamp(26px,3.4vw,38px)}
p{margin:0 auto 14px}p span{display:block;max-width:66ch;color:var(--soft)}
figure{margin:26px auto 0}img{display:block;width:100%;height:auto}figcaption{margin-top:10px;font-size:15px;color:var(--soft)}
a{color:var(--gold);text-underline-offset:3px}a:focus-visible,.pic:focus-visible{outline:2px solid var(--gold);outline-offset:3px}
.two{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr);gap:clamp(24px,4vw,60px);align-items:start}.two figure{margin-top:0}
table{width:100%;border-collapse:collapse;margin-top:22px}th,td{text-align:left;padding:11px 14px 11px 0;border-top:1px solid var(--line);vertical-align:top}thead th{border:0;font-weight:400;font-size:15px;color:var(--soft)}tbody th{font-weight:600;white-space:nowrap}.num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}td:last-child{padding-right:0}
.slide{display:none}
@media(max-width:820px){.slide{display:block;color:var(--ink)}.two{grid-template-columns:minmax(0,1fr)}.wide{overflow-x:auto}.wide img{width:820px;max-width:none}}
@media(max-width:560px){.what{display:none}}
</style></head><body>
<section><h1>The Great Bell, level by level</h1><p><span>A museum of metal in one great bell above the clouds. Eleven levels lie round an open shaft. A gong rises in it from the Fire to the Lamp, and two ways in the thickness of the wall join the same levels on foot.</span></p>
${show('section', 'Section from south to north: the bridge of links and the Cymbals on the left, the bells under the lip, seven rings one over the other round the shaft, the Dancer at the top, the Fire below and The Hold on the right', true)}</section>
<section><h2>The same bell from the south</h2><p><span>Section from west to east, looking north. The halls are narrower here than in the south and north, and the two ways lie between two levels. The cut passes through the Brass Bell and the Bidri Bell.</span></p>
${show('cross-section', 'Section from west to east: the Brass Bell on the left, the Bidri Bell on the right, seven rings one over the other round the shaft, the open lotus of the Dancer at the top, the Fire below', true)}</section>
<section><h2>Eleven levels</h2><p><span>A name opens the plan of its level. Heights are metres above the mouth of the bell. Stands are the places for works, ${STANDS.length} in all.</span></p>
<table><thead><tr><th scope="col">Level</th><th scope="col" class="num">Height</th><th scope="col" class="num">Stands</th><th scope="col" class="what">What it is</th></tr></thead><tbody>
${LEVELS.map(([name, y, id, what]) => `<tr><th scope="row"><a href="${{ crown: 'dancer', mouth: 'plan', lip: 'plan' }[id] ?? `level-${id}`}.png">${name}</a></th><td class="num">${y} m</td><td class="num">${n(id)}</td><td class="what">${what}</td></tr>`).join('\n')}
</tbody></table></section>
<section><div class="two"><div><h2>The lowest level</h2><p><span>One arrives from the south, over the Chain and through the Cymbals. Eight bells stand round the shaft, each a hall of one metal, joined by bridges. In the north, under the lip, three bridges lead to The Hold: ${['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'][HOLD.filter((r) => !r.id.includes('bridge')).length]} decks with ${hold} stands, for the great engines among others.</span></p><p><span>The Hold was built after the first plan. It lies on this level and does not count as one of its own.</span></p></div>
${show('plan', 'Plan of the lowest level: the Round with the gong in the middle, eight bells round it, The Hold in the north, the gate and the bridge of links in the south, the lip as a dashed ring')}</div></section>
<section><h2>The Dancer, the seven rings and the Fire</h2><p><span>All nine at one scale. No two rings have the same outline. The way up is red, the way down is dotted, and they meet at every ring.</span></p>
${show('levels', 'Nine round plans at one scale: the Dancer, Lamp, Sky, Body, Voice, Field, Market, House and the Fire')}</section>
<section><h2>The hall at the top</h2><p><span>One enters from the south, facing the Dancer. Eight leaves stand open to the sky by day and by night, each above the bell of its own metal.</span></p>
${show('dancer', 'Plan of the hall of the Dancer with its eight leaves, and the list of its twelve works', true)}</section>
<section><h2>The map a visitor holds</h2><p><span>It is drawn as an astrolabe, with one plate for each floor. This is the design sheet; the map in the museum has grown since.</span></p>
${show('map', 'The map as a brass astrolabe with the names of the floors on its rim, and a small plate for each floor', true)}</section>
<section><h2>Where the drawings come from</h2><p><span>The walls come from <a href="../../outbox/9/design/plan.mjs">plan.mjs</a>. The stands, The Hold and the names of the works come from the museum's own files, as of 30 December 2026. How it all fits together: <a href="../ARCHITECTURE.md">ARCHITECTURE.md</a>. The side views of single halls and the first design: <a href="../DRAWINGS.md">DRAWINGS.md</a>.</span></p></section>
<script>{ const s = document.querySelector('.wide'); s.scrollLeft = (s.scrollWidth - s.clientWidth) * 0.62 }</script>
</body></html>
`)
console.log(fs.readdirSync(TO).map((f) => `${f} ${(fs.statSync(path.join(TO, f)).size / 1e6).toFixed(2)} MB`).join('\n'))
