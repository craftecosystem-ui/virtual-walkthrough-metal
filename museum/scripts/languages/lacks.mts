/** Which texts a language of this site does not have: npx tsx --conditions=react-server scripts/languages/lacks.mts hi bn */
import { ENGLISH, wordsOf, type Lang } from '../../src/metal/i18n/core'
for (const l of process.argv.slice(2) as Lang[]) { const w = await wordsOf(l); console.log(l, Object.keys(ENGLISH.text).filter((k) => !(w.text as Record<string, string>)[k]).join(' ') || 'has every text', '| rooms:', Object.keys(ENGLISH.rooms).filter((k) => !(w.rooms as Record<string, unknown>)[k]).join(' ') || 'every one') }
