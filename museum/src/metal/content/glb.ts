export interface GlbReport {
  w: number
  h: number
  d: number
  triangles: number
  bytes: number
  textures: number
}
export class GlbError extends Error {}

const KNOWN = new Set(['KHR_mesh_quantization', 'EXT_meshopt_compression', 'EXT_texture_webp', 'KHR_texture_transform', 'KHR_materials_unlit'])
export const MAX_JSON = 16 * 1024 * 1024

type V3 = [number, number, number]
type M4 = number[]
interface Gltf {
  asset?: { version?: string }
  extensionsRequired?: string[]
  scene?: number
  scenes?: { nodes?: number[] }[]
  nodes?: { mesh?: number; children?: number[]; matrix?: number[]; translation?: number[]; rotation?: number[]; scale?: number[] }[]
  meshes?: { primitives: { attributes: Record<string, number>; indices?: number; mode?: number }[] }[]
  accessors?: { count: number; min?: number[]; max?: number[]; componentType: number; normalized?: boolean }[]
  images?: { uri?: string }[]
  buffers?: { uri?: string }[]
  textures?: unknown[]
}

export function glbHeader(b: Uint8Array): { length: number; json: number } {
  if (b.byteLength < 20) throw new GlbError('This file is too short to be a GLB model.')
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength)
  if (v.getUint32(0, true) !== 0x46546c67) throw new GlbError('This is not a GLB model. Export it as “glTF binary (.glb)”.')
  if (v.getUint32(4, true) !== 2) throw new GlbError('This GLB uses an old version. Export it again as glTF 2.0.')
  const json = v.getUint32(12, true)
  if (v.getUint32(16, true) !== 0x4e4f534a || json === 0 || json > MAX_JSON) throw new GlbError('This GLB is damaged: its description cannot be read.')
  return { length: v.getUint32(8, true), json }
}

const IDENTITY: M4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
const mul = (a: M4, b: M4): M4 => Array.from({ length: 16 }, (_, i) => { const c = i >> 2, r = i & 3; return a[r] * b[c * 4] + a[r + 4] * b[c * 4 + 1] + a[r + 8] * b[c * 4 + 2] + a[r + 12] * b[c * 4 + 3] })
const apply = (m: M4, [x, y, z]: V3): V3 => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]]
function local(n: NonNullable<Gltf['nodes']>[number]): M4 {
  if (n.matrix?.length === 16) return n.matrix
  const [x, y, z, w] = n.rotation ?? [0, 0, 0, 1], [a, b, c] = n.scale ?? [1, 1, 1], [p, q, r] = n.translation ?? [0, 0, 0]
  return [(1 - 2 * (y * y + z * z)) * a, 2 * (x * y + z * w) * a, 2 * (x * z - y * w) * a, 0, 2 * (x * y - z * w) * b, (1 - 2 * (x * x + z * z)) * b, 2 * (y * z + x * w) * b, 0, 2 * (x * z + y * w) * c, 2 * (y * z - x * w) * c, (1 - 2 * (x * x + y * y)) * c, 0, p, q, r, 1]
}
const RANGE: Record<number, number> = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }

export function inspectGlb(head: Uint8Array, bytes = head.byteLength): GlbReport {
  const { length, json } = glbHeader(head)
  if (length !== bytes) throw new GlbError('This GLB is incomplete: the file is not as long as it says. Upload it again.')
  if (head.byteLength < 20 + json) throw new GlbError('This GLB is damaged: its description cannot be read.')
  let g: Gltf
  try {
    g = JSON.parse(new TextDecoder().decode(head.subarray(20, 20 + json))) as Gltf
  } catch {
    throw new GlbError('This GLB is damaged: its description cannot be read.')
  }
  const odd = (g.extensionsRequired ?? []).filter((e) => !KNOWN.has(e))
  if (odd.length) throw new GlbError(`This GLB needs ${odd.join(', ')}, which the museum cannot open. Export it without that compression.`)
  if ([...(g.images ?? []), ...(g.buffers ?? [])].some((x) => x.uri && !x.uri.startsWith('data:'))) throw new GlbError('This GLB points to other files. Export it with its textures embedded.')
  const lo: V3 = [Infinity, Infinity, Infinity], hi: V3 = [-Infinity, -Infinity, -Infinity]
  let triangles = 0, seen = 0
  const walk = (i: number, parent: M4, depth: number) => {
    const n = g.nodes?.[i]
    if (!n || depth > 64 || ++seen > 100_000) return
    const m = mul(parent, local(n))
    for (const p of (n.mesh !== undefined && g.meshes?.[n.mesh]?.primitives) || []) {
      const a = g.accessors?.[p.attributes.POSITION]
      if (!a || (p.mode ?? 4) !== 4) continue
      triangles += Math.floor((p.indices !== undefined ? (g.accessors?.[p.indices]?.count ?? 0) : a.count) / 3)
      if (a.min?.length !== 3 || a.max?.length !== 3) continue
      const k = a.normalized ? RANGE[a.componentType] || 1 : 1
      for (let c = 0; c < 8; c++) apply(m, [0, 1, 2].map((e) => ((c >> e) & 1 ? a.max! : a.min!)[e] / k) as V3).forEach((v, e) => { lo[e] = Math.min(lo[e], v); hi[e] = Math.max(hi[e], v) })
    }
    for (const c of n.children ?? []) walk(c, m, depth + 1)
  }
  for (const r of g.scenes?.[g.scene ?? 0]?.nodes ?? []) walk(r, IDENTITY, 0)
  const size = hi.map((v, e) => v - lo[e])
  if (!triangles || size.some((v) => !Number.isFinite(v)) || size[1] <= 0) throw new GlbError('This GLB has no solid model in it.')
  return { w: size[0], h: size[1], d: size[2], triangles, bytes, textures: g.textures?.length ?? 0 }
}
