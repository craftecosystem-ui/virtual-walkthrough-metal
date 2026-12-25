const METAL_ = process.env.METAL ??= decodeURIComponent(new URL('../', import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1').replace(/\/$/, '')
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const need = createRequire(`${METAL_}/tools/sketch/package.json`), sharp = need('sharp');
sharp.concurrency(2);
sharp.cache(false);
const [from, to, up = 'yup', only = ''] = process.argv.slice(2);

class Grow {
  constructor(T, n = 1 << 16) { this.T = T; this.a = new T(n); this.n = 0; }
  push(x) { if (this.n === this.a.length) { const b = new this.T(this.a.length * 2); b.set(this.a); this.a = b; } this.a[this.n++] = x; }
  done() { return this.a.subarray(0, this.n); }
}

class Pairs {
  constructor() { this.size = 1 << 16; this.slot = new Int32Array(this.size).fill(-1); this.a = new Grow(Int32Array); this.b = new Grow(Int32Array); }
  at(v, t) {
    let h = (Math.imul(v, 73856093) ^ Math.imul(t, 19349663)) & (this.size - 1);
    for (;;) {
      const s = this.slot[h];
      if (s < 0) break;
      if (this.a.a[s] === v && this.b.a[s] === t) return s;
      h = (h + 1) & (this.size - 1);
    }
    const i = this.a.n;
    this.a.push(v); this.b.push(t); this.slot[h] = i;
    if (i * 2 > this.size) {
      this.size *= 4; this.slot = new Int32Array(this.size).fill(-1);
      for (let k = 0; k <= i; k++) { let g = (Math.imul(this.a.a[k], 73856093) ^ Math.imul(this.b.a[k], 19349663)) & (this.size - 1); while (this.slot[g] >= 0) g = (g + 1) & (this.size - 1); this.slot[g] = k; }
    }
    return i;
  }
}

function readObj(file) {
  const fd = fs.openSync(file, 'r'), buf = Buffer.allocUnsafe(1 << 24), v = new Grow(Float32Array), col = new Grow(Float32Array), vt = new Grow(Float32Array), sets = new Map();
  let keep = Buffer.alloc(0), lib = '', cur = null;
  const set = (n) => { if (!sets.has(n)) sets.set(n, { pairs: new Pairs(), index: new Grow(Uint32Array) }); cur = sets.get(n); };
  const line = (b, s, e) => {
    while (s < e && (b[s] === 32 || b[s] === 9)) s++;
    const c = b[s], d = b[s + 1];
    const num = () => {
      while (s < e && (b[s] === 32 || b[s] === 9)) s++;
      if (s >= e) return NaN;
      let g = 1, x = 0, p = 0, ex = 0;
      const q = s;
      if (b[s] === 45) { g = -1; s++; } else if (b[s] === 43) s++;
      for (; s < e; s++) { const k = b[s]; if (k >= 48 && k <= 57) { x = x * 10 + k - 48; if (p) p++; } else if (k === 46) p = 1; else break; }
      if (s === q) { s++; return NaN; }
      if (b[s] === 101 || b[s] === 69) { s++; let eg = 1; if (b[s] === 45) { eg = -1; s++; } else if (b[s] === 43) s++; for (; s < e && b[s] >= 48 && b[s] <= 57; s++) ex = ex * 10 + b[s] - 48; ex *= eg; }
      return g * x * 10 ** (ex - (p ? p - 1 : 0));
    };
    if (c === 118 && (d === 32 || d === 9)) { s += 1; v.push(num()); v.push(num()); v.push(num()); const r = num(); if (r === r) { const g = num(), bl = num(); if (bl === bl) { col.push(r); col.push(g); col.push(bl); } } }
    else if (c === 118 && d === 116) { s += 2; vt.push(num()); vt.push(num()); }
    else if (c === 102 && (d === 32 || d === 9)) {
      s += 1; if (!cur) set('');
      const nv = v.n / 3, nt = vt.n / 2;
      let first = -1, last = -1;
      while (s < e) {
        while (s < e && (b[s] === 32 || b[s] === 9)) s++;
        if (s >= e || b[s] === 13) break;
        const int = () => { let g = 1, x = 0, any = false; if (b[s] === 45) { g = -1; s++; } while (s < e && b[s] >= 48 && b[s] <= 57) { x = x * 10 + b[s] - 48; s++; any = true; } return any ? g * x : 0; };
        const a = int(); let t = 0;
        if (b[s] === 47) { s++; t = int(); if (b[s] === 47) { s++; int(); } }
        if (!a) { while (s < e && b[s] !== 32) s++; continue; }
        const i = cur.pairs.at(a < 0 ? nv + a : a - 1, t < 0 ? nt + t : t - 1);
        if (first < 0) first = i; else { if (last >= 0) { cur.index.push(first); cur.index.push(last); cur.index.push(i); } last = i; }
      }
    } else if (c === 117) set(b.toString('utf8', s, e).trim().replace(/^usemtl\s+/, ''));
    else if (c === 109) lib = b.toString('utf8', s, e).trim().replace(/^mtllib\s+/, '');
  };
  for (;;) {
    const n = fs.readSync(fd, buf, 0, buf.length, null);
    if (!n) break;
    const b = keep.length ? Buffer.concat([keep, buf.subarray(0, n)]) : buf.subarray(0, n);
    let s = 0;
    for (;;) { const e = b.indexOf(10, s); if (e < 0) break; line(b, s, e && b[e - 1] === 13 ? e - 1 : e); s = e + 1; }
    keep = Buffer.from(b.subarray(s));
  }
  if (keep.length) line(keep, 0, keep.length);
  fs.closeSync(fd);
  const P = v.done(), T = vt.done(), C = col.n === v.n ? col.done() : null;
  return { lib, parts: [...sets].filter(([, x]) => x.index.n).map(([name, x]) => {
    const n = x.pairs.a.n, p = new Float32Array(n * 3), uv = T.length ? new Float32Array(n * 2) : null, c = C ? new Uint8Array(n * 4) : null;
    for (let i = 0; i < n; i++) {
      const a = x.pairs.a.a[i], t = x.pairs.b.a[i];
      for (let k = 0; k < 3; k++) { p[i * 3 + k] = P[a * 3 + k]; if (c) c[i * 4 + k] = Math.round(Math.min(1, Math.max(0, C[a * 3 + k] > 1 ? C[a * 3 + k] / 255 : C[a * 3 + k])) * 255); }
      if (c) c[i * 4 + 3] = 255;
      if (uv && t >= 0) { uv[i * 2] = T[t * 2]; uv[i * 2 + 1] = 1 - T[t * 2 + 1]; }
    }
    return { name, p, uv, c, index: x.index.done() };
  }) };
}

function readPly(file) {
  const b = fs.readFileSync(file), end = b.indexOf('end_header'), head = b.toString('latin1', 0, end).split(/\r?\n/), els = [], pics = [];
  let at = b.indexOf(10, end) + 1, form = '';
  for (const l of head) {
    const w = l.trim().split(/\s+/);
    if (w[0] === 'format') form = w[1];
    else if (w[0] === 'comment' && /^TextureFile$/i.test(w[1] || '')) pics.push(l.trim().replace(/^comment\s+TextureFile\s+/i, ''));
    else if (w[0] === 'element') els.push({ name: w[1], n: +w[2], props: [] });
    else if (w[0] === 'property') els.at(-1).props.push(w[1] === 'list' ? { list: w[2], type: w[3], name: w[4] } : { type: w[1], name: w[2] });
  }
  const size = { char: 1, int8: 1, uchar: 1, uint8: 1, short: 2, int16: 2, ushort: 2, uint16: 2, int: 4, int32: 4, uint: 4, uint32: 4, float: 4, float32: 4, double: 8, float64: 8 };
  const little = form !== 'binary_big_endian';
  const get = { char: (o) => b.readInt8(o), uchar: (o) => b[o], short: (o) => (little ? b.readInt16LE(o) : b.readInt16BE(o)), ushort: (o) => (little ? b.readUInt16LE(o) : b.readUInt16BE(o)), int: (o) => (little ? b.readInt32LE(o) : b.readInt32BE(o)), uint: (o) => (little ? b.readUInt32LE(o) : b.readUInt32BE(o)), float: (o) => (little ? b.readFloatLE(o) : b.readFloatBE(o)), double: (o) => (little ? b.readDoubleLE(o) : b.readDoubleBE(o)) };
  Object.assign(get, { int8: get.char, uint8: get.uchar, int16: get.short, uint16: get.ushort, int32: get.int, uint32: get.uint, float32: get.float, float64: get.double });
  const plain = form === 'ascii', stop = b.length;
  const word = () => {
    while (at < stop && b[at] <= 32) at++;
    const q = at;
    let g = 1, x = 0, p = 0, ex = 0;
    if (b[at] === 45) { g = -1; at++; } else if (b[at] === 43) at++;
    for (; at < stop; at++) { const k = b[at]; if (k >= 48 && k <= 57) { x = x * 10 + k - 48; if (p) p++; } else if (k === 46 && !p) p = 1; else break; }
    if (b[at] === 101 || b[at] === 69) { at++; let eg = 1; if (b[at] === 45) { eg = -1; at++; } else if (b[at] === 43) at++; for (; b[at] >= 48 && b[at] <= 57; at++) ex = ex * 10 + b[at] - 48; ex *= eg; }
    if (at < stop && b[at] > 32) { while (at < stop && b[at] > 32) at++; return +b.toString('latin1', q, at); }
    return g * x * 10 ** (ex - (p ? p - 1 : 0));
  };
  const one = (t) => { if (plain) return word(); const x = get[t](at); at += size[t]; return x; };
  let P = null, C = null, UV = null;
  const pairs = new Pairs(), index = new Grow(Uint32Array), wedge = new Grow(Float32Array);
  let useWedge = false, FI = null, MV = null, MT = null, more = 0;
  const multi = els.some((e) => e.name === 'multi_texture_face');
  for (const e of els) {
    if (multi && e.name === 'face') {
      FI = new Int32Array(e.n * 3);
      for (let i = 0; i < e.n; i++) for (const p of e.props) if (p.list) { const n = one(p.list), a = new Array(n); for (let k = 0; k < n; k++) a[k] = one(p.type); if (/vertex_ind/.test(p.name)) FI.set(a.slice(0, 3), i * 3); } else one(p.type);
    } else if (e.name === 'multi_texture_vertex') {
      MV = new Float32Array(e.n * 2);
      for (let i = 0; i < e.n; i++) for (const p of e.props) { const x = one(p.type); if (p.name === 'u') MV[i * 2] = x; else if (p.name === 'v') MV[i * 2 + 1] = 1 - x; }
    } else if (e.name === 'multi_texture_face') {
      MT = new Int32Array(FI.length).fill(-1);
      for (let i = 0; i < e.n; i++) { let tn = i, a = null; for (const p of e.props) if (p.list) { const n = one(p.list); a = new Array(n); for (let k = 0; k < n; k++) a[k] = one(p.type); } else { const x = one(p.type); if (p.name === 'tn') tn = x; else if (p.name === 'tx') more = Math.max(more, x); } if (a) MT.set(a.slice(0, 3), tn * 3); }
    } else if (e.name === 'vertex') {
      const id = (...n) => e.props.findIndex((p) => n.includes(p.name)), x = id('x'), y = id('y'), z = id('z'), r = id('red', 'r', 'diffuse_red'), g = id('green', 'g', 'diffuse_green'), l = id('blue', 'b', 'diffuse_blue'), s = id('s', 'u', 'texture_u'), t = id('t', 'v', 'texture_v'), row = new Float64Array(e.props.length);
      P = new Float32Array(e.n * 3); C = r >= 0 ? new Uint8Array(e.n * 4) : null; UV = s >= 0 && t >= 0 ? new Float32Array(e.n * 2) : null;
      const scale = r >= 0 && /float|double/.test(e.props[r].type) ? 255 : 1;
      for (let i = 0; i < e.n; i++) {
        for (let k = 0; k < row.length; k++) row[k] = one(e.props[k].type);
        P[i * 3] = row[x]; P[i * 3 + 1] = row[y]; P[i * 3 + 2] = row[z];
        if (C) { C[i * 4] = row[r] * scale; C[i * 4 + 1] = row[g] * scale; C[i * 4 + 2] = row[l] * scale; C[i * 4 + 3] = 255; }
        if (UV) { UV[i * 2] = row[s]; UV[i * 2 + 1] = 1 - row[t]; }
      }
    } else {
      for (let i = 0; i < e.n; i++) {
        let face = null, uvs = null;
        for (const p of e.props) {
          if (p.list) { const n = one(p.list), a = new Array(n); for (let k = 0; k < n; k++) a[k] = one(p.type); if (/vertex_ind/.test(p.name)) face = a; else if (/texcoord/.test(p.name)) uvs = a; } else one(p.type);
        }
        if (e.name !== 'face' || !face) continue;
        useWedge ||= !!uvs?.length;
        const ids = face.map((v, k) => { if (!uvs?.length) return pairs.at(v, -1); const a = uvs[k * 2], c = uvs[k * 2 + 1], q = (Math.round(a * 65535) << 15) ^ Math.round(c * 65535), j = pairs.at(v, q); while (wedge.n < (j + 1) * 2) wedge.push(0); wedge.a[j * 2] = a; wedge.a[j * 2 + 1] = 1 - c; return j; });
        for (let k = 2; k < ids.length; k++) { index.push(ids[0]); index.push(ids[k - 1]); index.push(ids[k]); }
      }
    }
  }
  if (FI) {
    useWedge = !!MV;
    for (let i = 0; i < FI.length; i++) { const q = MT ? MT[i] : -1, j = pairs.at(FI[i], q); if (MV) { while (wedge.n < (j + 1) * 2) wedge.push(0); if (q >= 0) { wedge.a[j * 2] = MV[q * 2]; wedge.a[j * 2 + 1] = MV[q * 2 + 1]; } } index.push(j); }
    if (more) console.error('several pictures in one PLY:', more + 1);
  }
  const n = pairs.a.n, p = new Float32Array(n * 3), c = C ? new Uint8Array(n * 4) : null, uv = useWedge ? wedge.a.subarray(0, n * 2) : UV ? new Float32Array(n * 2) : null;
  for (let i = 0; i < n; i++) {
    const a = pairs.a.a[i];
    p.set(P.subarray(a * 3, a * 3 + 3), i * 3);
    if (c) c.set(C.subarray(a * 4, a * 4 + 4), i * 4);
    if (uv && !useWedge) uv.set(UV.subarray(a * 2, a * 2 + 2), i * 2);
  }
  return { pics, parts: [{ name: '', p, uv, c, index: index.done() }] };
}

const dir = path.dirname(from), near = fs.readdirSync(dir), find = (n) => { const b = path.win32.basename(n.replace(/["']/g, '').trim()).toLowerCase(); return near.find((f) => f.toLowerCase() === b); };
const obj = /\.obj$/i.test(from), m = obj ? readObj(from) : readPly(from), maps = new Map(), notes = [];
const PIC = /\.(jpe?g|png|tiff?|bmp|webp)$/i;
if (obj) {
  const stem = path.basename(from).replace(/\.obj$/i, '').toLowerCase(), lib = (m.lib && find(m.lib)) || near.find((f) => /\.mtl$/i.test(f) && f.toLowerCase().startsWith(stem));
  if (lib) { let cur = ''; for (const l of fs.readFileSync(`${dir}/${lib}`, 'utf8').split(/\r?\n/)) { const t = l.trim(); if (/^newmtl\s/i.test(t)) cur = t.replace(/^newmtl\s+/i, ''); else if (/^map_Kd\s/i.test(t)) { const w = t.replace(/^map_Kd\s+/i, ''), f = find(w) || find(w.split(/\s+/).at(-1)); if (f) maps.set(cur, f); else notes.push('picture missing: ' + w); } } } else notes.push('no material file');
  if (!maps.size) { const f = near.filter((x) => PIC.test(x) && !/normal|disp|bump|preview|thumb|screenshot|rough|occl|_ao/i.test(x)).sort((a, b) => fs.statSync(`${dir}/${b}`).size - fs.statSync(`${dir}/${a}`).size); const own = f.find((x) => x.toLowerCase().startsWith(stem)) || (f.length === 1 ? f[0] : ''); if (own) for (const p of m.parts) maps.set(p.name, own); }
} else if (m.pics.length) { const f = find(m.pics[0]); if (f) maps.set('', f); else notes.push('picture missing: ' + m.pics[0]); }
else { const stem = path.basename(from).replace(/\.ply$/i, '').toLowerCase(), f = near.find((x) => PIC.test(x) && x.toLowerCase().startsWith(stem)); if (f && m.parts[0].uv) maps.set('', f); }

const bins = [], views = [], acc = [], pushBin = (a, target) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = (4 - (b.length % 4)) % 4, off = bins.reduce((s, x) => s + x.length, 0); bins.push(b); if (pad) bins.push(Buffer.alloc(pad)); views.push({ buffer: 0, byteOffset: off, byteLength: b.length, ...(target ? { target } : {}) }); return views.length - 1; };
const images = [], textures = [], materials = [], prims = [], pictures = {};
const tex = new Map();
for (const p of m.parts) {
  if (up === 'zup') for (let i = 0; i < p.p.length; i += 3) { const y = p.p[i + 1]; p.p[i + 1] = p.p[i + 2]; p.p[i + 2] = -y; }
  const lo = [1e30, 1e30, 1e30], hi = [-1e30, -1e30, -1e30];
  for (let i = 0; i < p.p.length; i++) { const k = i % 3, x = p.p[i]; if (x < lo[k]) lo[k] = x; if (x > hi[k]) hi[k] = x; }
  acc.push({ bufferView: pushBin(p.p, 34962), componentType: 5126, count: p.p.length / 3, type: 'VEC3', min: lo, max: hi });
  const at = { POSITION: acc.length - 1 }, f = p.uv && maps.get(p.name);
  if (f) { acc.push({ bufferView: pushBin(p.uv, 34962), componentType: 5126, count: p.uv.length / 2, type: 'VEC2' }); at.TEXCOORD_0 = acc.length - 1; }
  else if (p.c) { acc.push({ bufferView: pushBin(p.c, 34962), componentType: 5121, normalized: true, count: p.c.length / 4, type: 'VEC4' }); at.COLOR_0 = acc.length - 1; }
  acc.push({ bufferView: pushBin(p.index, 34963), componentType: 5125, count: p.index.length, type: 'SCALAR' });
  const mat = { pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.8 }, doubleSided: true };
  if (f) {
    if (!tex.has(f)) {
      const s = sharp(`${dir}/${f}`, { limitInputPixels: false }), q = await s.metadata(), wide = Math.max(q.width, q.height); pictures[f] = `${q.width} x ${q.height}`;
      const d = wide > 8192 ? await s.resize(8192, 8192, { fit: 'inside' }).jpeg({ quality: 95 }).toBuffer() : /^(jpeg|png)$/.test(q.format) && q.space === 'srgb' && q.depth === 'uchar' ? fs.readFileSync(`${dir}/${f}`) : await s.toColourspace('srgb').jpeg({ quality: 96 }).toBuffer();
      images.push({ bufferView: pushBin(d), mimeType: d[0] === 0x89 ? 'image/png' : 'image/jpeg' }); textures.push({ source: images.length - 1 }); tex.set(f, textures.length - 1);
    }
    mat.pbrMetallicRoughness.baseColorTexture = { index: tex.get(f) };
  }
  materials.push(mat);
  prims.push({ attributes: at, indices: acc.length - 1, material: materials.length - 1 });
}
if (!prims.length) { console.error('no surface in ' + from); process.exit(1); }
const total = bins.reduce((s, x) => s + x.length, 0), js = { asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }], meshes: [{ primitives: prims }], materials, accessors: acc, bufferViews: views, buffers: [{ byteLength: total }], ...(images.length ? { images, textures } : {}) };
let j = Buffer.from(JSON.stringify(js)); j = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, 32)]);
const h = Buffer.alloc(20); h.write('glTF', 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + j.length + total, 8); h.writeUInt32LE(j.length, 12); h.write('JSON', 16);
const k = Buffer.alloc(8); k.writeUInt32LE(total, 0); k.write('BIN\0', 4);
const o = fs.openSync(to, 'w'); for (const x of [h, j, k, ...bins]) fs.writeSync(o, x); fs.closeSync(o);
console.log(JSON.stringify({ triangles: m.parts.reduce((s, p) => s + p.index.length / 3, 0), points: m.parts.reduce((s, p) => s + p.p.length / 3, 0), parts: m.parts.length, colours: m.parts.some((p) => p.c), pictures, notes }));
