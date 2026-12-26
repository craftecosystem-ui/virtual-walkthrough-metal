import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

export const LIMIT = 0.1

export function narrow(m, w, h, at = [2, 3, 4, 6]) {
  const { pos, uv, idx } = m, up = new Int32Array(uv.length / 2).map((_, i) => i), top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i }, n = idx.length
  for (let t = 0; t < n; t += 3) { const a = top(idx[t]); up[top(idx[t + 1])] = a; up[top(idx[t + 2])] = a }

  const V = up.length, keys = new Float64Array(n); for (let t = 0; t < n; t += 3) for (let e = 0; e < 3; e++) { const a = idx[t + e], b = idx[t + ((e + 1) % 3)]; keys[t + e] = Math.min(a, b) * V + Math.max(a, b) }
  keys.sort(); const A = new Float64Array(V), P = new Float64Array(V), S = new Float64Array(V); let all = 0
  for (let i = 0; i < n; ) { let j = i + 1; while (j < n && keys[j] === keys[i]) j++; if (j === i + 1) { const b = keys[i] % V, a = (keys[i] - b) / V; P[top(a)] += Math.hypot((uv[a * 2] - uv[b * 2]) * w, (uv[a * 2 + 1] - uv[b * 2 + 1]) * h) } i = j }
  for (let t = 0; t < n; t += 3) {
    const [i, j, k] = [idx[t], idx[t + 1], idx[t + 2]], r = top(i), u = [0, 1, 2].map((e) => pos[j * 3 + e] - pos[i * 3 + e]), v = [0, 1, 2].map((e) => pos[k * 3 + e] - pos[i * 3 + e]), s = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2
    A[r] += (Math.abs((uv[j * 2] - uv[i * 2]) * (uv[k * 2 + 1] - uv[i * 2 + 1]) - (uv[k * 2] - uv[i * 2]) * (uv[j * 2 + 1] - uv[i * 2 + 1])) / 2) * w * h; S[r] += s; all += s
  }
  const D = []; for (let r = 0; r < V; r++) if (S[r] && A[r]) D.push([A[r] / S[r], A[r]])
  D.sort((a, b) => a[0] - b[0]); let half = D.reduce((n, d) => n + d[1], 0) / 2, usual = 0; for (const d of D) if ((half -= d[1]) <= 0) { usual = d[0]; break }
  const out = at.map(() => 0); for (let r = 0; r < V; r++) if (S[r] && P[r] > 0.3 && A[r] / S[r] > usual / 16) { const wide = (2 * A[r]) / P[r]; at.forEach((x, i) => { if (wide < x) out[i] += S[r] }) }
  return out.map((v) => v / (all || 1))
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [{ NodeIO }, { ALL_EXTENSIONS }, { MeshoptDecoder }] = await Promise.all([import('@gltf-transform/core'), import('@gltf-transform/extensions'), import('meshoptimizer')]); await MeshoptDecoder.ready
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }), i = process.argv.indexOf('--only'), only = i > 0 ? process.argv[i + 1].split(',') : null
  const dir = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : path.resolve(import.meta.dirname, '../../public/pieces'), rows = []
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.glb') && (!only || only.includes(f.split('.')[0])))) {
    const d = await io.read(path.join(dir, f)); let all = 0; const sum = [0, 0, 0, 0]
    for (const nd of d.getRoot().listNodes()) for (const p of nd.getMesh()?.listPrimitives() ?? []) {
      const t = p.getMaterial()?.getBaseColorTexture(); if (!t || !p.getAttribute('TEXCOORD_0')) continue
      const T = p.getAttribute('TEXCOORD_0'), O = p.getAttribute('POSITION'), uv = new Float32Array(T.getCount() * 2), pos = new Float32Array(O.getCount() * 3), e = []
      for (let k = 0; k < T.getCount(); k++) { uv.set(T.getElement(k, e).slice(0, 2), k * 2); pos.set(O.getElement(k, e).slice(0, 3), k * 3) }
      const n = p.getIndices().getCount() / 3; narrow({ pos, uv, idx: p.getIndices().getArray() }, ...t.getSize()).forEach((v, k) => (sum[k] += v * n)); all += n
    }
    if (all) rows.push([f, ...sum.map((v) => v / all)])
  }
  rows.sort((a, b) => b[2] - a[2] || b[3] - a[3]); console.log('share of the surface on patches narrower than 2, 3, 4, 6 px'); for (const r of rows) console.log(r[0].padEnd(36), r.slice(1).map((v) => (v * 100).toFixed(1).padStart(6)).join(''))
  const bad = rows.filter((r) => !r[0].endsWith('.far.glb') && r[2] > LIMIT); if (bad.length) { console.log('OVER THE LIMIT:', bad.map((r) => r[0]).join(', ')); process.exitCode = 1 }
}
