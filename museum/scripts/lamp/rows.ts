/**
 * Reckons the light of the rows of lamps in the two halls of the Lamp, writes it as one file into public/world/lamp and its name into src/metal/engine/rowsfile.ts.
 * Whoever changes a lamp in src/metal/engine/rows.ts, or how its light is reckoned, runs it again and takes the old file away:
 *   npx tsx --conditions=react-server scripts/lamp/rows.ts
 */
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { gzipSync } from 'node:zlib'
import { lightIn, rowsOfHalf } from '../../src/metal/engine/rows'
import { FILE, laid, type RowsLit } from '../../src/metal/engine/rowsfile'

const TO = path.join(import.meta.dirname, '../../public/world/lamp'), CODE = path.join(import.meta.dirname, '../../src/metal/engine/rowsfile.ts')
void lightIn(rowsOfHalf()).then((l) => {
  const z = gzipSync(laid(l as RowsLit), { level: 9 }), name = `rows.${createHash('sha256').update(z).digest('hex').slice(0, 8)}.bin`
  mkdirSync(TO, { recursive: true }); writeFileSync(path.join(TO, name), z); writeFileSync(CODE, readFileSync(CODE, 'utf8').replace(FILE, name)); console.log(name, z.length, 'bytes')
})
