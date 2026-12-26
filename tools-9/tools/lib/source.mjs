import fs from 'node:fs'
import path from 'node:path'
import { inflateRawSync } from 'node:zlib'

export function unzip(file) {
  const b = fs.readFileSync(file), out = new Map()
  let e = b.length - 22; while (e >= 0 && b.readUInt32LE(e) !== 0x06054b50) e--
  if (e < 0) throw new Error('not a zip: ' + file)
  for (let i = 0, n = b.readUInt16LE(e + 10), p = b.readUInt32LE(e + 16); i < n; i++) {
    if (b.readUInt32LE(p) !== 0x02014b50) throw new Error('damaged zip: ' + file)
    const how = b.readUInt16LE(p + 10), size = b.readUInt32LE(p + 20), full = b.readUInt32LE(p + 24), nl = b.readUInt16LE(p + 28), at = b.readUInt32LE(p + 42), name = b.toString('utf8', p + 46, p + 46 + nl)
    if (full > 1e9) throw new Error(`${name} is too large`)
    if (!name.endsWith('/')) { const s = at + 30 + b.readUInt16LE(at + 26) + b.readUInt16LE(at + 28), d = b.subarray(s, s + size); out.set(name, how === 8 ? inflateRawSync(d, { maxOutputLength: 1e9 }) : d) }
    p += 46 + nl + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32)
  }
  return out
}
export async function openSource(io, file) {
  if (file.endsWith('.glb')) return io.read(file)
  const zip = unzip(file), main = [...zip.keys()].find((n) => n.endsWith('.gltf')), json = JSON.parse(zip.get(main).toString('utf8')), resources = {}
  for (const r of [...(json.buffers ?? []), ...(json.images ?? [])]) if (r.uri && !r.uri.startsWith('data:')) { const d = zip.get(path.posix.join(path.posix.dirname(main), decodeURIComponent(r.uri))); if (!d) throw new Error('missing in the zip: ' + r.uri); resources[r.uri] = new Uint8Array(d) }
  return io.readJSON({ json, resources })
}

export const KEY = (pc) => pc.source.split('-').pop().slice(0, 6)
