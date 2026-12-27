import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fitRim } from '../../src/metal/ui/planNames'

const css = (f: string) => readFileSync(`src/metal/ui/${f}.css`, 'utf8')
test('every name on the rim of the map has room in its field, and few are set smaller', () => {
  const small: string[] = []; let seen = 0
  for (const f of readdirSync('src/metal/i18n/words').filter((n) => n.endsWith('.json'))) for (const [, floor, name] of readFileSync(`src/metal/i18n/words/${f}`, 'utf8').matchAll(/"map\.floor\.(\w+)":\s*"([^"]+)"/g)) { const n = fitRim(name); seen++; assert.ok(n > 0.7 && n <= 1, `${f} ${floor}: ${n}`); if (n < 1) small.push(`${f} ${floor}`) }
  assert.ok(seen >= 190, `${seen} names read`)
  assert.deepEqual(small, ['sat.json field']); assert.match(css('Map'), /7\.4px \* var\(--fit, 1\)/)
})
test('the bar of a work is moved clear of the map from right to left as well: its rule knows how wide the map is', () => {
  const rule = /\.ui-prompt\.is-visible \{([^}]*)\}/.exec(css('rtl'))?.[1] ?? ''; assert.match(rule, /--clear: calc\(/); assert.match(rule, /var\(--clear\)/)
})
