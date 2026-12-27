import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fitRim } from '../../src/metal/ui/planNames'

const css = (f: string) => readFileSync(`src/metal/ui/${f}.css`, 'utf8')
test('every name on the rim of the map has room in its field, and few are set smaller', () => {
  const small: string[] = []
  for (const f of readdirSync('src/metal/i18n/words').filter((n) => n.endsWith('.json'))) for (const [k, v] of Object.entries(JSON.parse(readFileSync(`src/metal/i18n/words/${f}`, 'utf8')) as Record<string, string>)) if (/^map\.floor\.\w+$/.test(k)) { const n = fitRim(v); assert.ok(n > 0.7 && n <= 1, `${f} ${k}: ${n}`); if (n < 1) small.push(`${f} ${k}`) }
  assert.deepEqual(small, ['sat.json map.floor.field']); assert.match(css('Map'), /7\.4px \* var\(--fit, 1\)/)
})
test('the bar of a work is moved clear of the map from right to left as well: its rule knows how wide the map is', () => {
  const rule = /\.ui-prompt\.is-visible \{([^}]*)\}/.exec(css('rtl'))?.[1] ?? ''; assert.match(rule, /--clear: calc\(/); assert.match(rule, /var\(--clear\)/)
})
