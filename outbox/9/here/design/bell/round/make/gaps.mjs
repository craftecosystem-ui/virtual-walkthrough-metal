const METAL_ = process.env.METAL ??= decodeURIComponent(new URL('../../../../', import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1').replace(/\/$/, '')
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
const here = `${METAL_}/design/bell/round`, file = (n) => import(pathToFileURL(path.join(process.cwd(), 'node_modules', n)))
const [THREE, BVH] = await Promise.all([file('three/build/three.module.js'), file('three-mesh-bvh/build/index.module.js')])
const broken = process.argv.includes('broken'), all = [], from = []
const read = (f, who, cutRim) => { const b = fs.readFileSync(f), n = b.readUInt32LE(12), g = JSON.parse(b.toString('utf8', 20, 20 + n)), at = 28 + n
  const get = (i, w) => { const a = g.accessors[i], v = g.bufferViews[a.bufferView], T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array }[a.componentType]; return new T(b.buffer.slice(b.byteOffset + at + v.byteOffset, b.byteOffset + at + v.byteOffset + a.count * w * T.BYTES_PER_ELEMENT)) }
  for (const m of g.meshes) { const p = m.primitives[0], P = get(p.attributes.POSITION, 3), I = get(p.indices, 1), skin = g.materials[p.material].name
    for (let i = 0; i < I.length; i += 3) { const t = [I[i], I[i + 1], I[i + 2]].flatMap((k) => [P[k * 3], P[k * 3 + 1], P[k * 3 + 2]]); if (cutRim && Math.min(t[1], t[4], t[7]) > 7.45 && Math.hypot(t[0], t[2]) < 10.7) continue; all.push(...t); from.push(`${who}/${skin}`) } } }
read(`${here}/out/rooms/round/room.glb`, 'round', broken)
for (const f of ['gong', 'shaft-mouth', 'shaft-house', 'shaft-market', 'shaft-field', 'shaft-voice', 'shaft-body', 'shaft-sky', 'shaft-lamp']) read(`${here}/near/${f}.glb`, f)
const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(all), 3))
const tree = new BVH.MeshBVH(geo, { indirect: true }), ray = new THREE.Ray()
const eyes = []; for (const r of [11.4, 12.6, 14, 15.6, 18.6, 20.4]) for (let k = 0; k < 24; k++) { const a = ((k + r) * Math.PI) / 12; eyes.push([r * Math.sin(a), 1.62, -r * Math.cos(a)]) }
for (const r of [5.5, 9]) for (let k = 0; k < 12; k++) { const a = (k * Math.PI) / 6 + .2; eyes.push([r * Math.sin(a), 1.62, -r * Math.cos(a)]) }
const M = 1500, open = {}, behind = {}; let shot = 0, out = 0, back = 0
for (const e of eyes) for (let i = 0; i < M; i++) { const y = 1 - (2 * i + 1) / M, q = Math.sqrt(1 - y * y), a = i * 2.399963, d = [q * Math.cos(a), y, q * Math.sin(a)]; shot++
  ray.origin.fromArray(e); ray.direction.fromArray(d); const h = tree.raycastFirst(ray, THREE.DoubleSide)
  if (!h) {
    const R = 22.4, b = e[0] * d[0] + e[2] * d[2], A = d[0] ** 2 + d[2] ** 2, t = (-b + Math.sqrt(Math.max(0, b * b - A * (e[0] ** 2 + e[2] ** 2 - R * R)))) / A, x = e[0] + d[0] * t, z = e[2] + d[2] * t, yy = e[1] + d[1] * t
    const door = Math.abs(x) < 1.6 && Math.abs(z) > 21 && yy > -.1 && yy < 3.4, pit = d[1] < 0 && Math.hypot(e[0] - (d[0] / d[1]) * (e[1] + 1), e[2] - (d[2] / d[1]) * (e[1] + 1)) < 10.9
    const s = (56 - e[1]) / d[1], crown = d[1] > 0 && Math.hypot(e[0] + d[0] * s, e[2] + d[2] * s) < 11.2
    if (door || pit || crown) continue; out++; const k = `r ${Math.hypot(...[e[0], e[2]]).toFixed(1)} height ${Math.round((Math.asin(d[1]) * 180) / Math.PI / 5) * 5}°`; open[k] = (open[k] ?? 0) + 1; continue }
  if (h.face.normal.dot(ray.direction) > 0 && from[h.faceIndex].startsWith('round/')) { back++; const k = `${from[h.faceIndex]} ${h.point.toArray().map((x) => x.toFixed(1))}`; behind[k] = (behind[k] ?? 0) + 1 } }
const top = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, n]) => `${k} (${n})`).join('; ')
console.log(`${eyes.length} places, ${shot} rays${broken ? ', rim taken away' : ''}\nout where they must not: ${out}  ${top(open)}\nthe Round's faces from behind: ${back} (${((back / shot) * 100).toFixed(3)} %)  ${top(behind)}`)
process.exit(out ? 1 : 0)
