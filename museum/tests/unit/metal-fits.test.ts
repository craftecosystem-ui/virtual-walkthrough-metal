import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { below } from '../../src/metal/ui/column'
import { fitRim, northOf } from '../../src/metal/ui/planNames'

const css = (f: string) => readFileSync(`src/metal/ui/${f}.css`, 'utf8')
test('every name on the rim of the map has room in its field, and few are set smaller', () => {
  const small: string[] = []; let seen = 0
  for (const f of readdirSync('src/metal/i18n/words').filter((n) => n.endsWith('.json'))) for (const [, floor, name] of readFileSync(`src/metal/i18n/words/${f}`, 'utf8').matchAll(/"map\.floor\.(\w+)":\s*"([^"]+)"/g)) { const n = fitRim(name); seen++; assert.ok(n > 0.7 && n <= 1, `${f} ${floor}: ${n}`); if (n < 1) small.push(`${f} ${floor}`) }
  assert.ok(seen >= 190, `${seen} names read`)
  assert.deepEqual(small, ['kn.json mouth', 'sat.json field', 'te.json mouth']); assert.match(css('Map'), /7\.4px \* var\(--fit, 1\)/)
})
test('the bar of a work is moved clear of the map from right to left as well: its rule knows how wide the map is', () => {
  const rule = /\.ui-prompt\.is-visible \{([^}]*)\}/.exec(css('rtl'))?.[1] ?? ''; assert.match(rule, /--clear: calc\(/); assert.match(rule, /var\(--clear\)/)
})
test('the word for north is large enough to be read under the arrow of the map, or the arrow stands alone', () => {
  for (const f of readdirSync('src/metal/i18n/words').filter((n) => n.endsWith('.json'))) { const n = northOf(JSON.parse(readFileSync(`src/metal/i18n/words/${f}`, 'utf8')).text['map.north']); assert.ok(n === 0 || (n >= 4.5 && n <= 6.5), f) }
  assert.equal(northOf('N'), 6.5)
})
test('what leaves room for the open map knows the card it has now', () => {
  assert.doesNotMatch(css('GongCard') + css('rtl') + css('stone-ui'), /mm-card|--mm-w/); assert.match(css('GongCard'), /:has\(\.ui-map:not\(\[hidden\]\) \.ui-map__card\)/)
  assert.match(readFileSync('src/metal/sutradhar/look.ts', 'utf8'), /\.ui-map__dot/)
})
test('the numbers the stylesheet reads about the toolbar, the name of the room and the hints are measured', () => {
  const c = readFileSync('src/metal/ui/column.ts', 'utf8'); for (const k of ['--bar-w', '--bar-h', '--under', '--hint-h']) { assert.ok(c.includes(`'${k}'`), k); assert.ok(css('stone-ui').includes(`var(${k}`), k) }
  const h = readFileSync('src/metal/ui/Hud.tsx', 'utf8'); for (const k of ['useNameBox(ref)', 'useHintHeight(ref', 'useClearOfJump(ref']) assert.ok(h.includes(k), k)
})
test('the hint goes together with its words: no empty box is left to fade', () => {
  assert.match(readFileSync('src/metal/ui/Hud.tsx', 'utf8'), /className="ui-hint__items">\{start && /); assert.match(readFileSync('src/styles.css', 'utf8'), /\.ui-hint:not\(\.is-visible\) \{\s*visibility: hidden;\s*\}/)
})
test('on a phone the row of buttons waits behind one button while a work is open, and none of it is lost', () => {
  const h = readFileSync('src/metal/ui/Hud.tsx', 'utf8'), c = readFileSync('src/metal/ui/stone-ui.css', 'utf8')
  const row = h.slice(h.indexOf('className="ui-hud__right"')); assert.ok(row.indexOf('st-row-btn') < row.indexOf('<AccountMenu') && row.indexOf('<AccountMenu') < row.indexOf('<nav'), 'the button comes first for the keyboard too'); assert.match(row, /st-row-btn" aria-label=\{t\('hud\.controls'\)\} aria-expanded=\{row\}/)
  assert.match(c, /\n\.ui-icon-btn\.st-row-btn \{ display: none; \}\n@media \(max-width: 720px\) \{\n {2}\.ui-icon-btn\.st-row-btn \{ display: inline-flex; width: 44px; height: 44px;/); assert.ok(c.includes(".ui-hud__right[data-row='shut'] > :not(.st-row-btn) { display: none; }"))
})
test('the label of a work ends before the compass to the gong on a phone, and the name of the room does not lie over an open work', () => {
  const c = css('Compass'); assert.match(c, /\.st:has\(\.cp-far\):not\(:has\(\.ui-hint\.is-visible\)\) \.ui-prompt \{ box-sizing: border-box; max-width: calc\([^;]* - 124px\); \}/); assert.ok(c.includes('.st:has(.ui-hint.is-visible) .cp-far { display: none; }'))
  assert.match(c, /\.ui-hud__title\.st-where\[data-low\] \{ max-width: calc\([^;]* - 124px\); \}/, 'the name of a room below the row ends before the compass too'); assert.match(readFileSync('src/metal/ui/column.ts', 'utf8'), /offsetHeight > BESIDE \|\| broken\(el\)/)
  assert.match(css('stone-ui'), /@media \(max-width: 640px\) \{ \.ui-prompt:has\(\.ui-prompt__mark\) \{ box-sizing: border-box; flex-wrap: wrap;/, 'the words about the tap go below a long name: beside it they broke it into letters')
  assert.ok(css('stone-ui').includes("@media (max-width: 980px), (max-height: 560px) { .st[data-phase='inspect'] .st-where { visibility: hidden; } }"))
})
test('the card of the gong stands under the row of buttons, and only the list of the floors gives way', () => {
  const g = css('GongCard'); assert.match(g, /--head: calc\(var\(--edge\) \+ var\(--safe-t\) \+ max\(56px, var\(--bar-h, 0px\) \+ 8px\)\)/); assert.match(g, /--room: calc\(100dvh \/ var\(--a11y-zoom, 1\) - var\(--head\) - var\(--foot\)\)/, 'large letters make the window smaller')
  assert.match(g, /@media \(min-width: 641px\) and \(min-height: 561px\) \{\s*\.gc \{ display: flex; flex-direction: column;[^}]*top: var\(--head\);[^}]*max-height: var\(--room\); \}\s*\.gc > \* \{ flex: none; \}/); assert.match(g, /\.gc-list \{ display: block; flex: 0 1 auto; min-height: [^;]+; overflow: hidden auto;/)
  assert.match(g, /\.gc\[data-open\] \{ overflow: hidden auto;/, 'long words on a phone: the card scrolls, nothing is cut off')
})
test('the dot between the name of a work and what a press does stands only where both are in one line', () => {
  const name = { offsetTop: 9, offsetHeight: 21 }; assert.equal(below(name, { offsetTop: 12 }), false, 'beside it, in the middle of its line'); assert.equal(below({ offsetTop: 9, offsetHeight: 63 }, { offsetTop: 33 }), false, 'beside a name of three lines'); assert.equal(below(name, { offsetTop: 32 }), true, 'in a line of its own')
  assert.match(readFileSync('src/metal/ui/Hud.tsx', 'utf8'), /useDotBetween\(ref, !!show\)/); assert.match(css('stone-ui'), /\.ui-prompt\[data-lines\] \.ui-prompt__sep \{ display: none; \}/)
})
test('on a phone the card of a room on its way ends beside the round buttons of the bells, however long its own buttons are', () => {
  const c = css('stone-ui'), sk = css('Strike'), ca = css('Carillon'), px = (s: string, r: RegExp) => Number(r.exec(s)?.[1] ?? NaN), keeps = (r: string) => [...c.matchAll(new RegExp(`:has\\(\\.st-coming button\\):has\\(\\.${r}\\) \\.st-bringing \\{ inset-inline-end: calc\\(var\\(--edge\\) \\+ var\\(--safe-r\\) \\+ (\\d+)px\\)`, 'g'))].map((m) => Number(m[1]))
  const small = sk.slice(sk.indexOf('@media (max-width: 640px) and (max-height: 820px)')), disc = 2 * px(small, /\.sk \{[^}]*padding: (\d+)px/) + px(small, /\.gc-strike \{ width: (\d+)px/) + 2, whole = px(sk, /@media \(max-width: 640px\) \{ \.sk \{ width: (\d+)px/)
  const bells = ca.slice(ca.indexOf('@media (max-width: 640px) and (min-height: 561px)')), eight = 2 * px(bells, /\.ca \{ padding: (\d+)px/) + 2 * px(bells, /--bell: (\d+)px/) + px(bells, /gap: \d+px (\d+)px; \}/) + 2
  assert.deepEqual([disc, whole, eight], [106, 148, 122]); const [low, tall] = keeps('sk'), [ring] = keeps('ca'); assert.ok(low >= disc + 8, `${low}`); assert.ok(tall >= whole + 8, `${tall}`); assert.ok(ring >= eight + 8, `${ring}`)
  assert.match(c, /\.st:has\(\.st-coming button\) \.sk\[data-told\] \{ width: auto;/, 'a bell that is struck meanwhile does not open over the card')
})
test('on a phone the card of a room on its way begins below the compass to the gong', () => {
  const c = css('Compass'), top = /\.cp-far \{ position: fixed;[^}]*top: calc\((var\(--edge\) \+ var\(--safe-t\) \+ max\(56px, var\(--bar-h, 0px\) \+ 8px\))\)/.exec(c)?.[1]; assert.ok(top, 'where the compass stands')
  assert.ok(c.includes(`.st-bringing { --chip: 46px; top: max(var(--column), calc(${top} + var(--chip) + 6px)); }`), 'the same line, and its height below it'); assert.match(c, /\.cp-step \{[^}]*min-height: 44px/); assert.match(c, /\.st:has\(\.cp-far\[data-rides\]\)[^{]*\.st-bringing \{ --chip: 158px; \}/)
})
