/**
 * Where the files of a room lie in its archives, read before anything is packed. Only the list of names at the end of each archive is fetched, not the archive.
 */
/** The names in a zip, from its last bytes. `at`: where in the file those bytes begin. Undefined when the list begins before them. */
export function namesIn(tail, at) {
  const v = new DataView(tail.buffer, tail.byteOffset, tail.byteLength); let e = tail.byteLength - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--
  if (e < 0) throw new Error('is no whole zip'); const n = v.getUint16(e + 10, true), from = v.getUint32(e + 16, true); if (n === 0xffff || from === 0xffffffff) throw new Error('is a zip too large for this list')
  let k = from - at; if (k < 0) return undefined; const out = []
  for (let i = 0; i < n; i++) { if (v.getUint32(k, true) !== 0x02014b50) throw new Error('has a broken list of names'); const long = v.getUint16(k + 28, true); out.push(new TextDecoder().decode(tail.subarray(k + 46, k + 46 + long))); k += 46 + long + v.getUint16(k + 30, true) + v.getUint16(k + 32, true) }
  return out
}
/** What is wrong with where the files lie. The archive of a room holds a folder with the name of the room and in it room.json; skins, panoramas and the other hours may add to it, and none has files outside every folder. */
export function misplaced(id, zip, names) {
  const files = names.filter((n) => !n.endsWith('/')), whole = !/-(skins|panoramas|hours)\.zip$/.test(zip), top = files.filter((n) => !n.includes('/'))
  if (whole && !files.includes(`${id}/room.json`) && !files.includes(`rooms/${id}/room.json`)) { const is = files.find((n) => /(^|\/)room\.json$/.test(n)); return `${zip}: room.json has to lie at ${id}/room.json, ${is ? `it lies at ${is}` : 'and there is none'}` }
  return top.length ? `${zip}: these files lie outside every folder and would be lost: ${top.slice(0, 4).join(', ')}` : null
}
/** The names in an archive of a release, by its address. */
export async function namesAt(url, size) {
  for (const last of [65536, 1048576, size]) {
    const at = Math.max(0, size - last), r = await fetch(url, { headers: { range: `bytes=${at}-${size - 1}` } }); if (r.status !== 206) { await r.body?.cancel(); throw new Error(`does not give its last bytes: ${r.status}`) }
    const names = namesIn(new Uint8Array(await r.arrayBuffer()), at); if (names) return names
  }
  throw new Error('has no list of names')
}
