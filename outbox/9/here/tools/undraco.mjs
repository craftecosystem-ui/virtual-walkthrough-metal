const METAL_ = process.env.METAL ??= decodeURIComponent(new URL('../', import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1').replace(/\/$/, '')
import fs from 'node:fs';
import { createRequire } from 'node:module';

const need = createRequire(`${METAL_}/tools/sketch/package.json`);
const base = `${METAL_}/tools/sketch/node_modules/three/examples/jsm/libs/draco/gltf/draco_decoder.js`;
const box = {};
new Function('module', 'exports', 'require', '__dirname', '__filename', fs.readFileSync(base, 'utf8') + '\nmodule.exports = typeof DracoDecoderModule !== "undefined" ? DracoDecoderModule : module.exports;')(box, {}, need, '', '');
const D = await new Promise((done) => { const m = box.exports({ onModuleLoaded: (x) => done({ x }) }); if (m && typeof m.then === 'function' && !m.Decoder) m.then((x) => done({ x })); else if (m?.Decoder) done({ x: m }); });
const draco = D.x;

export function plain(file) {
  const b = fs.readFileSync(file), jl = b.readUInt32LE(12), js = JSON.parse(b.toString('utf8', 20, 20 + jl)), at = 20 + jl + 8, out = [];
  for (const m of js.meshes) for (const p of m.primitives) {
    const e = p.extensions?.KHR_draco_mesh_compression;
    if (!e) {
      const pick = (i) => { const a = js.accessors[i], v = js.bufferViews[a.bufferView], T = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[a.componentType], n = a.count * (a.type === 'VEC3' ? 3 : 1), wide = T.BYTES_PER_ELEMENT * (a.type === 'VEC3' ? 3 : 1), step = v.byteStride || wide, from = at + (v.byteOffset || 0) + (a.byteOffset || 0), raw = new Uint8Array(a.count * wide); for (let k = 0; k < a.count; k++) raw.set(b.subarray(from + k * step, from + k * step + wide), k * wide); return new T(raw.buffer, 0, n); };
      const P = pick(p.attributes.POSITION); if (!(P instanceof Float32Array)) throw new Error('positions in whole numbers');
      out.push({ P, I: p.indices === undefined ? Uint32Array.from({ length: P.length / 3 }, (_, i) => i) : Uint32Array.from(pick(p.indices)), mesh: js.meshes.indexOf(m) });
      continue;
    }
    const v = js.bufferViews[e.bufferView], data = b.subarray(at + (v.byteOffset || 0), at + (v.byteOffset || 0) + v.byteLength);
    const buf = new draco.DecoderBuffer(), dec = new draco.Decoder(), mesh = new draco.Mesh();
    buf.Init(new Int8Array(data), data.length);
    const st = dec.DecodeBufferToMesh(buf, mesh);
    if (!st.ok()) throw new Error(st.error_msg());
    const n = mesh.num_points(), f = mesh.num_faces(), a = dec.GetAttributeByUniqueId(mesh, e.attributes.POSITION), P = new Float32Array(n * 3), I = new Uint32Array(f * 3);
    let q = draco._malloc(P.byteLength); dec.GetAttributeDataArrayForAllPoints(mesh, a, draco.DT_FLOAT32, P.byteLength, q); P.set(new Float32Array(draco.HEAPF32.buffer, q, n * 3)); draco._free(q);
    q = draco._malloc(I.byteLength); dec.GetTrianglesUInt32Array(mesh, I.byteLength, q); I.set(new Uint32Array(draco.HEAPF32.buffer, q, f * 3)); draco._free(q);
    for (const x of [mesh, dec, buf]) draco.destroy(x);
    out.push({ P, I, mesh: js.meshes.indexOf(m) });
  }
  return { js, parts: out };
}

const [from, to] = process.argv.slice(2);
if (from) {
  const { js, parts } = plain(from), bins = [], views = [], acc = [], push = (a) => { const off = bins.reduce((s, x) => s + x.length, 0), b = Buffer.from(a.buffer, a.byteOffset, a.byteLength); bins.push(b); views.push({ buffer: 0, byteOffset: off, byteLength: b.length }); return views.length - 1; };
  let k = 0;
  for (const m of js.meshes) m.primitives = m.primitives.map(() => {
    const { P, I } = parts[k++], lo = [1e30, 1e30, 1e30], hi = [-1e30, -1e30, -1e30];
    for (let i = 0; i < P.length; i++) { const c = i % 3; if (P[i] < lo[c]) lo[c] = P[i]; if (P[i] > hi[c]) hi[c] = P[i]; }
    acc.push({ bufferView: push(P), componentType: 5126, count: P.length / 3, type: 'VEC3', min: lo, max: hi }, { bufferView: push(I), componentType: 5125, count: I.length, type: 'SCALAR' });
    return { attributes: { POSITION: acc.length - 2 }, indices: acc.length - 1 };
  });
  const total = bins.reduce((s, x) => s + x.length, 0), g = { asset: { version: '2.0' }, scene: js.scene || 0, scenes: js.scenes, nodes: js.nodes, meshes: js.meshes, accessors: acc, bufferViews: views, buffers: [{ byteLength: total }] };
  for (const n of g.nodes) { delete n.skin; delete n.extensions; }
  let j = Buffer.from(JSON.stringify(g)); j = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, 32)]);
  const h = Buffer.alloc(20); h.write('glTF', 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + j.length + total, 8); h.writeUInt32LE(j.length, 12); h.write('JSON', 16);
  const t = Buffer.alloc(8); t.writeUInt32LE(total, 0); t.write('BIN\0', 4);
  fs.writeFileSync(to, Buffer.concat([h, j, t, ...bins]));
  console.log(from.split('/').at(-1), parts.map((p) => p.I.length / 3));
}
