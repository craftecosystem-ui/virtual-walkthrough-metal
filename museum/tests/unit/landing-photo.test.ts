import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'

/** The home page once promised, in every language, that the light is traced anew for a photograph. This museum draws an ordinary picture. */
test('the home page promises of a photograph only what photo mode does', () => {
  assert.ok(fs.readFileSync('src/metal/ui/session.ts', 'utf8').includes('export const canPhotograph = () => false')); assert.doesNotMatch(fs.readFileSync('app/landing/words.ts', 'utf8'), /traced again|bounce/)
  const all = fs.readdirSync('app/landing/home').filter((f) => f.endsWith('.json')); assert.equal(all.length, 22); for (const f of all) { const l = f.slice(0, -5), file = `src/metal/i18n/words/${l}.json`, said = fs.readFileSync(fs.existsSync(file) ? file : `src/metal/i18n/${l}.ts`, 'utf8').match(/["']photo\.hint\.touch["']\s*:\s*["'](.*?)["'],?\s*\n/)![1].split('·')[1].trim(), text = (JSON.parse(fs.readFileSync(`app/landing/home/${f}`, 'utf8')) as { features: { photo: [string, string] } }).features.photo[1]; assert.ok(text.startsWith(said), l) }
})
