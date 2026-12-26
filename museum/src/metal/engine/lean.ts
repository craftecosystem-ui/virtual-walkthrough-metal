import * as THREE from 'three'

type Kind = Uint8Array | Int8Array | Uint16Array | Int16Array | Float32Array
export function lean(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const sets = new Map<string, [string, THREE.InterleavedBufferAttribute][]>()
  for (const [name, a] of Object.entries(g.attributes)) { const q = a as THREE.InterleavedBufferAttribute; if (!q.isInterleavedBufferAttribute) return g; const at = q.offset * (q.data.array as Kind).BYTES_PER_ELEMENT, wide = q.data.stride * (q.data.array as Kind).BYTES_PER_ELEMENT; if (at % 4 || wide % 4 || (q.data.array as Kind).byteOffset % 4) return g; const k = q.data.array.constructor.name, l = sets.get(k); if (l) l.push([name, q]); else sets.set(k, [[name, q]]) }
  if (sets.size < 2) return g
  for (const list of sets.values()) {
    const kind = list[0][1].data.array as Kind, size = kind.BYTES_PER_ELEMENT, n = list[0][1].count, words = list.map(([, q]) => Math.ceil((q.itemSize * size) / 4)), row = words.reduce((a, b) => a + b, 0), to = new Uint32Array(n * row); let o = 0
    const data = new THREE.InterleavedBuffer(new (kind.constructor as new (b: ArrayBuffer) => Kind)(to.buffer), (row * 4) / size)
    list.forEach(([name, q], k) => { const from = q.data.array as Kind, src = new Uint32Array(from.buffer, from.byteOffset, from.byteLength >> 2), step = (q.data.stride * size) / 4, first = (q.offset * size) / 4, w = words[k]; for (let c = 0; c < w; c++) for (let i = 0, a = first + c, b = o + c; i < n; i++, a += step, b += row) to[b] = src[a]; g.setAttribute(name, new THREE.InterleavedBufferAttribute(data, q.itemSize, (o * 4) / size, q.normalized)); o += w })
  }
  return g
}

export class Waker {
  private list: THREE.BufferGeometry[] = []
  private mesh = new THREE.Mesh(undefined, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }))
  private scene = new THREE.Scene()
  private cam = new THREE.OrthographicCamera()
  private to = new THREE.WebGLRenderTarget(1, 1)
  constructor() { this.mesh.frustumCulled = false; this.scene.add(this.mesh) }
  add(l: THREE.BufferGeometry[]) { this.list.push(...l) }
  drop(l: THREE.BufferGeometry[]) { if (this.list.length) { const s = new Set(l); this.list = this.list.filter((g) => !s.has(g)) } }
  step(gl: THREE.WebGLRenderer, most = 2) {
    if (!this.list.length) return
    const was = gl.getRenderTarget(), t = performance.now(); gl.setRenderTarget(this.to)
    do { const g = this.list.shift()!, { start, count } = g.drawRange; g.setDrawRange(0, 3); this.mesh.geometry = g; gl.render(this.scene, this.cam); g.setDrawRange(start, count) } while (this.list.length && performance.now() - t < most)
    gl.setRenderTarget(was)
  }
}
