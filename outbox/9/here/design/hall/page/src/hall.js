import * as G from './gl.js';
import { VERT, COMMON, ENV, SKIN } from './skins.glsl.js';
import * as W from './works.glsl.js';

const canvas = document.getElementById('c'), gl = G.open(canvas), { V } = G;
const J = async (u) => (await fetch('/data/' + u)).json(), B = async (u) => (await fetch('/data/' + u)).arrayBuffer();
const I = async (u) => { const r = await fetch('/data/' + u); if (!r.ok) throw new Error('missing ' + u); return createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none', imageOrientation: 'flipY' }); };
const ask = new URLSearchParams(location.search), say = (...a) => console.log(...a);
const KIND = { brass: 0, copper: 1, iron: 2, verdigris: 3, silver: 4, lattice: 5, gold: 6, bidri: 7, vault: 8, vault2: 9, kerb: 10, clapper: 11, lantern: 12, stone: 13, stone2: 14, sand: 15, plinth: 16 };
const MARKS = { brass: 'plan', copper: 'beat', iron: 'forge', verdigris: 'beat', silver: 'beat', lattice: 'beat', gold: 'beat', bidri: 'beat', vault: 'plan', vault2: 'plan', sand: 'beat' };
const light = { flame: 1500, panes: 18, world: 4, expose: .35, lantern: 5200, flameC: [1, .70, .42], paneC: [.55, .72, 1], starC: [1, .74, .50], warm: [1, .90, .78] };
const AREA = 2.6e-4;

const progs = new Map();
function prog(vs, fs, defs) {
  const k = JSON.stringify([vs.length, fs.length, defs]);
  if (!progs.has(k)) progs.set(k, G.program(vs, fs, defs));
  return progs.get(k);
}

const caps = {};
async function cap(name, all) {
  if (caps[name]) return caps[name];
  const m = all[name];
  if (!m) { say('no capture', name); return null; }
  const buf = await B(`cap-${name}.bin`), rgb = gl.createTexture(), far = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_CUBE_MAP, rgb);
  gl.texStorage2D(gl.TEXTURE_CUBE_MAP, 7, gl.RGB9_E5, m.size, m.size);
  let at = 0;
  for (let l = 0; l < 7; l++) for (let f = 0; f < 6; f++) { const s = m.size >> l; gl.texSubImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, l, 0, 0, s, s, gl.RGB, gl.UNSIGNED_INT_5_9_9_9_REV, new Uint32Array(buf, at, s * s)); at += s * s * 4; }
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const soft = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_CUBE_MAP, soft);
  gl.texStorage2D(gl.TEXTURE_CUBE_MAP, 5, gl.RGB9_E5, 128, 128);
  for (let l = 0; l < 5; l++) for (let f = 0; f < 6; f++) { const s = 128 >> l; gl.texSubImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, l, 0, 0, s, s, gl.RGB, gl.UNSIGNED_INT_5_9_9_9_REV, new Uint32Array(buf, at, s * s)); at += s * s * 4; }
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.bindTexture(gl.TEXTURE_CUBE_MAP, far);
  gl.texStorage2D(gl.TEXTURE_CUBE_MAP, 1, gl.R16F, m.farSize, m.farSize);
  for (let f = 0; f < 6; f++) { gl.texSubImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, 0, 0, 0, m.farSize, m.farSize, gl.RED, gl.HALF_FLOAT, new Uint16Array(buf, at, m.farSize ** 2)); at += m.farSize ** 2 * 2; }
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  return caps[name] = { rgb, soft, far, at: m.at };
}
const bind = (list) => {
  const o = { C: list.concat(Array(4 - list.length).fill(list[0])).flatMap((c) => c.at) };
  list.forEach((c, i) => { o['R' + i] = c.rgb; o['D' + i] = c.far; o['S' + i] = c.soft; });
  return o;
};

const draws = [];
const LAMP = [0, 5.75, 0, 1.32];
let lut, stainT, CAST = null, WORKS = [];
function casts() {
  const N = 384, t = G.target(N * 4, N * 4, { samples: 4, mips: true }), from = [0, 2.2, -10.6];
  t.bind();
  gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND);
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  const shoot = (i, c, wide, from, pick) => {
    const d = V.len(V.sub(c, from)), VP = G.times(G.lens(2 * Math.atan(wide * 1.06 / d) * 180 / Math.PI, 1, .5, 40), G.view(from, c));
    gl.viewport(i % 4 * N, (i >> 2) * N, N, N);
    for (const q of draws) if (pick(q)) { q.pr.use().set({ VP, eye: from, expose: 1, mirror: 2, clipY: -50 }).set(q.u); gl.bindVertexArray(q.g.vao); q.g.many ? gl.drawElementsInstanced(gl.TRIANGLES, q.g.count, gl.UNSIGNED_INT, 0, q.g.many) : gl.drawElements(gl.TRIANGLES, q.g.count, gl.UNSIGNED_INT, 0); }
  };
  WORKS.forEach((w, i) => shoot(i, [w.x, w.y + (w.mid ?? .25), w.z], w.wide, from, (q) => q.work === w.key));
  const lamp = (q) => ['clapper', 'shelf', 'lantern', 'rod', 'flames', 'bowls'].includes(q.name);
  shoot(13, LAMP, LAMP[3], from, lamp);
  shoot(14, LAMP, LAMP[3], [0, 7.6, -10], lamp);
  gl.bindVertexArray(null);
  t.done();
  CAST = t.t;
}
async function load() {
  const [shell, shellBin, skins, all, stands, tips, lamps, lights] = await Promise.all([J('shell.json'), B('shell.bin'), J('skins.json'), J('caps.json'), J('stands.json'), J('tips.json'), J('lamps.json'), J('light.json')]);
  WORKS = stands.works;
  lut = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_3D, lut);
  gl.texStorage3D(gl.TEXTURE_3D, 1, gl.RGBA16F, 48, 48, 48);
  gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, 48, 48, 48, gl.RGBA, gl.HALF_FLOAT, new Uint16Array(await B('lut.f16')));
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_3D, k, v);
  stainT = G.picture(await I('stain.png'), { aniso: 8 });
  const S = {};
  for (const k of ['beat', 'forge', 'plan', 'rub', 'hunt']) S[k] = G.halfLevels(await B(k + '.f16'), skins[k].size, { aniso: 12, wrap: k === 'hunt' ? gl.CLAMP_TO_EDGE : gl.REPEAT });
  const pat = { bidri: G.picture(await I('bidri.png'), { aniso: 12, flip: false }), gold: G.picture(await I('gold.png'), { aniso: 12 }), silver: G.picture(await I('hunt.png'), { aniso: 12, wrap: gl.CLAMP_TO_EDGE }) };
  const plate = G.picture(await I('sand.png'), { aniso: 12, wrap: gl.CLAMP_TO_EDGE });
  const [hw, hh] = await J('hull.json'), hull = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, hull);
  gl.texStorage2D(gl.TEXTURE_2D, 7, gl.R16F, hw, hh);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, hw, hh, gl.RED, gl.FLOAT, new Float32Array(await B('hull.f32')));
  gl.generateMipmap(gl.TEXTURE_2D);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const cookie = G.picture(await I('cookie.png'), { wrapT: gl.CLAMP_TO_EDGE, min: gl.LINEAR });
  const rad = (a) => a * Math.PI / 180, boxed = stands.works.filter((w) => w.stand);
  const boxA = boxed.flatMap((w) => [w.x, w.z, w.stand[0] / 2, w.stand[1] / 2]), boxB = boxed.flatMap((w) => [w.y, Math.cos(rad(w.turn)), Math.sin(rad(w.turn)), 0]), ball = [...stands.works.flatMap((w) => [w.x, w.y + (w.mid ?? .25), w.z, w.wide]), ...LAMP];
  const flameI = V.mul(light.flameC, light.flame * AREA), KROW = [10.385, .13, 144, .5], DROWS = [1.36, .15, 54, .5, .97, .30, 54, 0], KEDGE = [10.55, .13], DEDGE = [1.55, .15, 1.15, .30];
  const same = { hull, skyP: light.world, cookie, boxA, boxB, ball, flameI, starI: light.lantern / (4 * Math.PI), starC: light.starC };
  const L = {};
  for (const k in lights) L[k] = G.half(await B(`light-${k}.f16`), lights[k][0], lights[k][1], { mips: true, wrapT: gl.CLAMP_TO_EDGE, wrap: k === 'dais' || k === 'drum' ? gl.REPEAT : gl.CLAMP_TO_EDGE });
  const near = (n) => {
    let m;
    if (n === 'petal0') return ['petal0-low', 'petal0-high', 'petal0-left', 'petal0-right'];
    if ((m = /^petal(\d)$/.exec(n))) return [`petal${m[1]}-low`, `petal${m[1]}-high`];
    if ((m = /^behind(\d)$/.exec(n))) { const a = +m[1], b = (a + 1) % 8; return [`petal${a}-low`, `petal${b}-low`, `petal${a}-high`, `petal${b}-high`]; }
    if ((m = /^kerb(\d)$/.exec(n))) return [`petal${m[1]}-low`];
    if ((m = /^(stand|foot)-(.+)$/.exec(n))) return ['stand-' + m[2], 'work-' + m[2]];
    if (['wall', 'frames', 'crown', 'panes'].includes(n)) return ['vault'];
    if (['clapper', 'shelf'].includes(n)) return ['clapper'];
    if (['lantern', 'rod'].includes(n)) return ['dome'];
    if (['tray', 'trayrim', 'trayrim2', 'wayrim', 'way', 'floor', 'dais', 'drum', 'collar', 'collar2'].includes(n)) return ['tray0', 'tray1', 'tray2', 'tray3'];
    return ['drum'];
  };
  for (const part of shell) {
    const g = G.geometry(part, shellBin);
    if (part.skin === 'sky') { draws.push({ name: part.name, g, pr: prog(VERT, COMMON + W.PANE, {}), u: { power: light.panes, tint: light.paneC } }); continue; }
    const list = (await Promise.all(near(part.name).map((c) => cap(c, all)))).filter(Boolean);
    if (!list.length) list.push(await cap('drum', all));
    const floor = ['floor', 'way', 'tray'].includes(part.name), baked = L[part.name], stand = /^stand-(.+)$/.exec(part.name)?.[1] ?? (['drum', 'collar2'].includes(part.name) ? stands.works[0].key : null);
    const defs = { KIND: KIND[part.skin], CAPS: list.length, ...(floor ? { FLOOR: 1 } : {}), ...(stand ? { TOP: 1 } : {}), ...(baked ? { BAKED: 1 } : {}), ...(part.skin === 'brass' ? { SHARP: 1, DAIS: 1 } : {}), ...(KIND[part.skin] <= 9 ? { STARS: 1 } : {}), ...((KIND[part.skin] <= 9 && part.skin !== 'brass') || part.skin === 'sand' ? { SOFT: 1 } : {}), ...(/^(petal[1-7]|behind)/.test(part.name) ? { CLOSE: 1 } : {}), ...(/^(petal|behind|stand|foot)/.test(part.name) ? { BOUNCE: 1 } : {}), ...(/^(stand|foot)/.test(part.name) ? { PLATE: 1 } : {}), ...(/^(petal|behind|kerb)/.test(part.name) ? { ROWS: 1 } : /^(dais|drum|collar|trayrim|wayrim)/.test(part.name) ? { ROWS: 2 } : floor ? { ROWS: 3 } : {}) };
    const la = part.name === 'dais' ? [1 / (2 * Math.PI * 1.55), 1 / 1.6, 0, 0] : part.name === 'drum' ? [1 / (2 * Math.PI * .44), 1 / 1.45, 0, 0] : part.name === 'tray' ? [1 / (lights.tray[2] ?? 22), 1 / (lights.tray[2] ?? 22), .5, .5] : [1 / 22, 1 / 22, .5, .5];
    draws.push({ name: part.name, g, floor, stand, sharp: part.skin === 'brass', pr: prog(VERT, COMMON + ENV + SKIN, defs), low: part.low, high: part.high, u: { ...bind(list), ...same, row: defs.ROWS === 1 ? KROW : defs.ROWS === 3 ? [...KROW, ...DROWS] : DROWS, edge: defs.ROWS === 1 ? KEDGE : defs.ROWS === 3 ? [...KEDGE, ...DEDGE] : DEDGE, stain: stainT, hit1: S[MARKS[part.skin] ?? 'beat'], rub: S.rub, pattern: pat[part.skin] ?? pat.bidri, huntS: S.hunt, huntAt: [skins.hunt.wide, skins.hunt.tall, 1.42], plate, light0: baked ?? L.floor, lightAt: la } });
  }
  const vertsF = [], idxF = [];
  for (let i = 0; i < 12; i++) for (let j = 0; j < 13; j++) { const t = i / 11, a = j / 12 * 2 * Math.PI, r = .0062 * Math.max(Math.sin(Math.PI * t ** .62), 0) ** .9 * (1 - t * .35); vertsF.push(r * Math.sin(a), .038 * t, r * Math.cos(a)); }
  for (let i = 0; i < 11; i++) for (let j = 0; j < 12; j++) idxF.push(i * 13 + j, i * 13 + j + 1, (i + 1) * 13 + j + 1, i * 13 + j, (i + 1) * 13 + j + 1, (i + 1) * 13 + j);
  const prof = [[0, 0], [.030, 0], [.040, .010], [.044, .020], [.041, .0215], [.036, .012], [.026, .006], [0, .005]], vb = [], nb = [], ib = [];
  prof.forEach(([r, y], i) => { const a = prof[Math.max(i - 1, 0)], b = prof[Math.min(i + 1, 7)], d = V.norm([b[1] - a[1], -(b[0] - a[0]), 0]); for (let j = 0; j < 25; j++) { const q = j / 24 * 2 * Math.PI; vb.push(r * Math.sin(q), y, r * Math.cos(q)); nb.push(d[0] * Math.sin(q), d[1], d[0] * Math.cos(q)); } });
  for (let i = 0; i < 7; i++) for (let j = 0; j < 24; j++) ib.push(i * 25 + j, i * 25 + j + 1, (i + 1) * 25 + j + 1, i * 25 + j, (i + 1) * 25 + j + 1, (i + 1) * 25 + j);
  const make = (P, N, idx) => { const a = new Float32Array(P), n = new Float32Array(N), e = new Uint32Array(idx), buf = new ArrayBuffer(a.byteLength + n.byteLength + e.byteLength); new Float32Array(buf, 0, a.length).set(a); new Float32Array(buf, a.byteLength, n.length).set(n); new Uint32Array(buf, a.byteLength + n.byteLength, e.length).set(e); return G.geometry({ at: { P: [0, a.length, 'float32'], N: [a.byteLength, n.length, 'float32'], I: [a.byteLength + n.byteLength, e.length, 'uint32'] } }, buf); };
  const Q = new Float32Array(lamps.flatMap((q) => [q[0], q[1], q[2], q[4]]));
  draws.push({ name: 'flames', g: G.instances(make(vertsF, vertsF, idxF), Q), pr: prog(W.FLAMEV, COMMON + W.FLAME, {}), u: { power: light.flame, tint: light.flameC } });
  draws.push({ name: 'bowls', g: G.instances(make(vb, nb, ib), Q), pr: prog(W.BOWLV, COMMON + ENV + SKIN, { KIND: 11, CAPS: 1 }), u: { ...bind([await cap('drum', all)]), ...same, stain: stainT, hit1: S.beat, rub: S.rub, pattern: pat.bidri, huntS: S.hunt, plate, light0: L.floor } });
  const only = ask.get('works')?.split(',');
  for (const [i, w] of stands.works.entries()) {
    if (only && !only.includes(w.key)) continue;
    const meta = await J(`work-${w.key}.json`), bin = await B(`work-${w.key}.bin`), see = all['work-' + w.key];
    const spots = lampsOf(w, i, tips);
    for (const [k, part] of meta.entries()) {
      const g = G.geometry(part, bin), n = part.at.P[1] / 3;
      const [c, r, nrm] = await Promise.all([I(`${w.key}-${k}-colour.png`), I(`${w.key}-${k}-rms.png`), part.pics.includes('relief') ? I(`${w.key}-${k}-relief.png`) : null]);
      const sd = new Uint16Array(await B(`see-${w.key}-${k}.f16`)), rows = Math.ceil(n / 1024), full = new Uint16Array(3072 * rows * 4);
      full.set(sd);
      const seeT = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, seeT);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, 3072, rows);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 3072, rows, gl.RGBA, gl.HALF_FLOAT, full);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      const vis = await Promise.all((spots.length > 4 ? [0, 1] : [0]).map((q) => I(`vis-${w.key}-${k}-${q}.png`)));
      const u = { ...bind([await cap('work-' + w.key, all)]), hull, colour: G.picture(c, { srgb: true, aniso: 12 }), rms: G.picture(r, { aniso: 12 }), see: seeT, seeW: 3072, pose: [w.x, w.y, w.z, w.turn * Math.PI / 180] };
      if (nrm) u.relief = G.picture(nrm, { aniso: 12 });
      vis.forEach((v, q) => { u['vis' + q] = G.picture(v, { wrap: gl.CLAMP_TO_EDGE }); });
      const pad = (a, z) => a.concat(Array(6 * z - a.length).fill(0));
      u.spotP = pad(spots.flatMap((s) => s.at), 3); u.spotD = pad(spots.flatMap((s) => s.dir), 3); u.spotC = pad(spots.flatMap((s) => V.mul(s.color, s.E * s.dist ** 2)), 3); u.spotK = pad(spots.flatMap((s) => [s.cos, 1 / ((1 - s.cos) * .55)]), 2);
      draws.push({ name: part.name, work: w.key, spots, g, pr: prog(W.WVERT, COMMON + ENV + W.WORK, { CAPS: 1, SPOTS: spots.length, ...(nrm ? { RELIEF: 1 } : {}), ...(i === 0 ? { DAIS: 1 } : {}) }), u });
    }
    say('work', w.key);
  }
  casts();
  gl.finish();
  const e = gl.getError();
  if (e) say('GL error after loading', e);
}

export function lampsOf(w, i, tips) {
  const T = Object.keys(tips).sort().map((k) => tips[k]), c = [w.x, w.y + (w.mid ?? .25), w.z], out = [];
  const add = (at, E, color) => { const d = V.sub(c, at), dist = V.len(d); out.push({ at, dir: V.norm(d), dist, E, color, cos: Math.cos(Math.atan((i === 0 ? .72 : w.wide) / dist)) }); };
  const warm = light.warm, tone = w.light ?? warm;
  if (w.tips) { for (const [k, E] of w.tips) add(T[k], E, tone); return out; }
  const a = Math.atan2(w.x, -w.z);
  add([.9 * Math.sin(a), 5.42, -.9 * Math.cos(a)], w.E ?? 9, tone);
  const m = (x) => ((x % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  let best = [1e9, 0];
  T.forEach((v, k) => { const q = Math.abs(m(Math.atan2(v[0], -v[2]) - a - 75 * Math.PI / 180 + Math.PI) - Math.PI); if (q < best[0]) best = [q, k]; });
  add(T[best[1]], (w.E ?? 9) * .6, tone);
  return out;
}

let R = null, off = null;
function sizes(w, h, o) {
  const k = [w, h, o.samples, o.mirror, o.widen].join();
  if (R?.k === k) return;
  if (R) for (const t of [R.main, R.floor, R.top, ...R.glow, ...R.wide]) t.free();
  R = { k, main: G.target(w, h, { samples: o.samples }), floor: G.target(Math.round(w * o.mirror * o.widen), Math.round(h * o.mirror * o.widen), { samples: o.samples, mips: true }), top: G.target(1024, 1024, { samples: o.samples, mips: true }), glow: [], wide: [] };
  for (let i = 0, a = w >> 1, b = h >> 1; i < 6 && b > 8; i++, a >>= 1, b >>= 1) { R.glow.push(G.target(a, b)); R.wide.push(G.target(a, b)); }
}
const vaoF = gl.createVertexArray();
const invert = (m) => {
  const a = m, b = new Array(16), s = [];
  const M = [[0, 1, 2, 3], [4, 5, 6, 7], [8, 9, 10, 11], [12, 13, 14, 15]].map((r) => r.map((i) => a[i])), A = M.map((r, i) => [...r, ...[0, 1, 2, 3].map((j) => (i === j ? 1 : 0))]);
  for (let c = 0; c < 4; c++) { let p = c; for (let r = c; r < 4; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;[A[c], A[p]] = [A[p], A[c]]; const d = A[c][c]; for (let k = 0; k < 8; k++) A[c][k] /= d; for (let r = 0; r < 4; r++) if (r !== c) { const f = A[r][c]; for (let k = 0; k < 8; k++) A[r][k] -= f * A[c][k]; } }
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) b[r * 4 + c] = A[r][c + 4];
  return b;
};
function scene(VP, eye, extra, skip, own) {
  gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
  gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  let last = null;
  for (const d of draws) {
    if (skip?.(d) || off?.test(d.work ? 'work' : d.name)) continue;
    if (d.pr !== last) { d.pr.use().set({ VP, eye, ...extra }); last = d.pr; }
    d.pr.set(d.u);
    if (d.sharp) d.pr.set({ figs: CAST });
    if (own && d.floor) d.pr.set(own.floor);
    if (own && d.stand) d.pr.set(d.stand === own.key ? own.top : { topOn: 0, floorT: own.top.floorT });
    gl.bindVertexArray(d.g.vao);
    d.g.many ? gl.drawElementsInstanced(gl.TRIANGLES, d.g.count, gl.UNSIGNED_INT, 0, d.g.many) : gl.drawElements(gl.TRIANGLES, d.g.count, gl.UNSIGNED_INT, 0);
  }
  gl.bindVertexArray(vaoF);
  prog(W.SKYV, COMMON + W.SKY, {}).use().set({ back: invert(VP), eye, power: light.world, ...extra });
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

function plate(eye, at, VP) {
  let best = null, most = 0;
  const look = V.norm(V.sub(at, eye));
  for (const [i, w] of WORKS.entries()) {
    const y = i ? w.y : 1.2405, a = i ? w.stand[0] / 2 : .44, b = i ? w.stand[1] / 2 : .44, d = V.sub([w.x, y, w.z], eye), far = V.len(d);
    if (eye[1] < y + .03 || far > 7 || V.dot(d, look) < .1) continue;
    const size = a * b * (eye[1] - y) / far ** 3;
    if (size > most) { most = size; best = { w, y, a, b }; }
  }
  if (!best) return null;
  const { w, y, a, b } = best, c = Math.cos(w.turn * Math.PI / 180), s = Math.sin(w.turn * Math.PI / 180), box = [9, 9, -9, -9];
  for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const x = w.x + c * u * a * 1.04 + s * v * b * 1.04, z = w.z - s * u * a * 1.04 + c * v * b * 1.04, q = Math.max(VP[3] * x + VP[7] * y + VP[11] * z + VP[15], .05), X = (VP[0] * x + VP[4] * y + VP[8] * z + VP[12]) / q, Y = (VP[1] * x + VP[5] * y + VP[9] * z + VP[13]) / q;
    box[0] = Math.min(box[0], X); box[1] = Math.min(box[1], Y); box[2] = Math.max(box[2], X); box[3] = Math.max(box[3], Y);
  }
  const mx = .12 * (box[2] - box[0]) + .02, my = .3 * (box[3] - box[1]) + .03, k = (v, m) => Math.min(Math.max(v, -m), m), x0 = k(box[0] - mx, 1.2), x1 = k(box[2] + mx, 1.2), y0 = k(box[1] - my, 1.3), y1 = k(box[3] + my, 1.3);
  if (x1 - x0 < .01 || y1 - y0 < .01) return null;
  return { key: w.key, y, tall: (y1 - y0) / 2 * canvas.height, VP: G.times([2 / (x1 - x0), 0, 0, 0, 0, 2 / (y1 - y0), 0, 0, 0, 0, 1, 0, -(x1 + x0) / (x1 - x0), -(y1 + y0) / (y1 - y0), 0, 1], VP) };
}

export function render(o = {}) {
  const { eye = [0, 1.62, 6.9], at = [0, 2.15, 0], fov = 47, w = canvas.width, h = canvas.height, samples = 4, mirror = 1, widen = 1.35, bloom = .012, expose = light.expose, edge = .12 } = o;
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  sizes(w, h, { samples, mirror, widen });
  off = o.skip ? new RegExp(o.skip) : null;
  for (const d of draws) if (o.lamps?.[d.work]) d.u.spotC = d.spots.flatMap((s, i) => V.mul(s.color.map((c, k) => c * (o.lamps.tone?.[k] ?? 1)), (o.lamps[d.work][i] ?? 0) * s.dist ** 2)).concat(Array(18).fill(0)).slice(0, 18);
  const P = G.lens(fov, w / h, .05, 70), view = G.view(eye, at), VP = G.times(P, view);
  const flipAt = (y) => [1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 2 * y, 0, 1], flip = flipAt(0), eyeM = [eye[0], -eye[1], eye[2]];
  gl.disable(gl.BLEND);
  R.floor.bind();
  const wf = 2 * Math.atan(Math.tan(fov * Math.PI / 360) * widen) * 180 / Math.PI, VPm = G.times(G.lens(wf, w / h, .05, 70), view);
  const pix = 2 * Math.tan(fov * Math.PI / 360) / h;
  scene(G.times(VPm, flip), eyeM, { expose: 1, mirror: 1, clipY: -.004, pix }, (d) => ['floor', 'way', 'tray', 'flames'].includes(d.name));
  R.floor.done();
  const T = plate(eye, at, VP);
  if (T) {
    R.top.bind();
    scene(G.times(T.VP, flipAt(T.y)), [eye[0], 2 * T.y - eye[1], eye[2]], { expose: 1, mirror: 1, clipY: T.y - .001, pix }, (d) => ['floor', 'way', 'tray', 'flames', 'bowls'].includes(d.name) || d.stand === T.key || (d.high && d.high[1] < T.y));
    R.top.done();
  }
  R.main.bind();
  scene(VP, eye, { expose: 2 ** expose, mirror: 0, clipY: -50, pix }, null, { floor: { floorT: R.floor.t, VPm, plane: 0, dens: .5 / Math.tan(fov * Math.PI / 360) * h * mirror }, key: T?.key, top: T ? { topOn: 1, floorT: R.top.t, VPm: T.VP, plane: T.y, dens: .5 / Math.tan(fov * Math.PI / 360) * h * 1024 / T.tall } : { topOn: 0, floorT: R.top.t } });
  R.main.done();
  gl.disable(gl.DEPTH_TEST);
  gl.bindVertexArray(vaoF);
  let src = R.main;
  R.glow.forEach((t, i) => { t.bind(); prog(W.FULL, W.BRIGHT, {}).use().set({ src: src.t, px: [1 / src.w, 1 / src.h], first: i ? 0 : 1, flameE: V.mul(light.flameC, light.flame * 2 ** expose) }); gl.drawArrays(gl.TRIANGLES, 0, 3); src = t; });
  let up = R.glow[R.glow.length - 1];
  gl.enable(gl.BLEND);
  for (let i = R.glow.length - 2; i >= 0; i--) {
    const t = R.glow[i];
    t.bind();
    gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); gl.blendColor(0, 0, 0, .6);
    prog(W.FULL, W.SPREAD, {}).use().set({ src: up.t, px: [1 / up.w, 1 / up.h] });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    up = t;
  }
  gl.disable(gl.BLEND);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, w, h);
  prog(W.FULL, W.FILM, {}).use().set({ src: R.main.t, glow: R.glow[0].t, lut, bloom, edge, grain: 1, px: [1 / w, 1 / h] });
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindVertexArray(null);
}

const read = new Uint8Array(4);
async function measure(o, n = 60) {
  render(o); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, read);
  const t = performance.now();
  for (let i = 0; i < n; i++) { render(o); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, read); }
  return (performance.now() - t) / n;
}
async function linear(name) {
  const { w, h, f } = R.main, a = new Float32Array(w * h * 4), o = new Float16Array(w * h * 3), k = 2 ** -light.expose;
  gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, a); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, j = ((h - 1 - y) * w + x) * 3, d = k / Math.max(1 - Math.max(a[i], a[i + 1], a[i + 2]), .0008); o[j] = a[i] * d; o[j + 1] = a[i + 1] * d; o[j + 2] = a[i + 2] * d; }
  await fetch('/save/still/' + name + '.f16', { method: 'POST', body: new Blob([o]) });
}
const still = async (o) => { render(o); if (o.linear) await linear(o.name); return new Promise((ok) => canvas.toBlob(async (b) => { await fetch('/save/still/' + o.name + '.png', { method: 'POST', body: b }); ok(gl.getError()); }, 'image/png')); };
window.hall = { render, still, measure, draws, light, ready: false };
load().then(() => { window.hall.ready = true; say('loaded', draws.length, 'draws', draws.reduce((a, d) => a + d.g.count / 3 * (d.g.many ?? 1), 0) | 0, 'triangles'); }).catch((e) => { console.error(String(e.stack ?? e)); window.hall.failed = String(e); });
