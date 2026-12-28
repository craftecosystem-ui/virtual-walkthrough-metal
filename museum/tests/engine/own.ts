import fs from 'node:fs'
import path from 'node:path'
import { unpublished } from '../../scripts/deploy/gather.mjs'

/** The works that are shown by permission lie in no archive and in no public run. OWN_WORKS names the folder on the computer that has them, with the files in it or in a folder for each work; without it a test says by name what it did not check. */
export const OWN = process.env.OWN_WORKS ?? ''
const NAMES: Record<string, string> = { '02ec408b': 'cryostat', '0d3ce81a': 'hearth' }
export const notChecked = OWN ? false : `not checked: ${unpublished().map((w) => NAMES[w.id] ?? w.id).join(', ')}`
export const ownFile = (id: string, f: string) => [path.join(OWN, f), path.join(OWN, id, f)].find((p) => fs.existsSync(p))
