import fs from 'node:fs'

const W = JSON.parse(fs.readFileSync(process.env.WORKS)).works
export const broken = (id) => !!W[id]?.more?.newNormals
export function trueNormals(doc) {
  const at = new Map(), sum = [], prims = doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()), of = prims.map((p) => {
    const a = p.getAttribute('POSITION'), e = [], k = new Uint32Array(a.getCount()); for (let i = 0; i < k.length; i++) { a.getElement(i, e); const key = e.join(','); let n = at.get(key); if (n === undefined) { n = sum.length / 3; at.set(key, n); sum.push(0, 0, 0) } k[i] = n } return k })
  prims.forEach((p, j) => { const a = p.getAttribute('POSITION'), x = p.getIndices().getArray(), A = [], B = [], C = []; for (let t = 0; t < x.length; t += 3) { a.getElement(x[t], A); a.getElement(x[t + 1], B); a.getElement(x[t + 2], C); const u = B.map((v, q) => v - A[q]), w = C.map((v, q) => v - A[q]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; for (let c = 0; c < 3; c++) for (let q = 0; q < 3; q++) sum[of[j][x[t + c]] * 3 + q] += n[q] } })
  prims.forEach((p, j) => { const N = new Float32Array(of[j].length * 3); for (let i = 0; i < of[j].length; i++) { const s = of[j][i] * 3, l = Math.hypot(sum[s], sum[s + 1], sum[s + 2]) || 1; for (let q = 0; q < 3; q++) N[i * 3 + q] = sum[s + q] / l } const b = p.getAttribute('NORMAL'); p.setAttribute('NORMAL', (b ? b.clone() : p.getAttribute('POSITION').clone()).setArray(N).setNormalized(false)) })
  return doc
}
